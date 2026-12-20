import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  type InboxCursor,
  encodeInboxCursor,
  parseInboxCursor,
} from "@/features/messages/inbox-cursor";
import type { InboxFilter } from "@/features/messages/inbox-filter";
import { INBOX_PAGE_SIZE, fetchInboxPage } from "@/features/messages/inbox-page";

import { type TestDatabase, testDatabase } from "./db";
import { type TestUser, createProfileFor, createSignedInUser, deleteUser } from "./supabase";

// More than two full pages, all with exactly the same created_at, so every
// page boundary falls inside a run of identical timestamps.
const TIED = INBOX_PAGE_SIZE * 2 + 10;
const OLDER = 5;

let db: TestDatabase;
let recipient: TestUser;
let other: TestUser;

beforeAll(async () => {
  db = testDatabase();
  recipient = await createSignedInUser();
  other = await createSignedInUser();
  await createProfileFor(recipient);
  await createProfileFor(other);
  // No API role may insert messages, so seed them directly (local database only).
  await db`
    insert into public.messages (recipient_id, body, created_at)
    select ${recipient.id}::uuid, 'tied ' || n, timestamptz '2026-12-01 12:00:00.123456+00'
    from generate_series(1, ${TIED}::int) as n`;
  await db`
    insert into public.messages (recipient_id, body, created_at)
    select ${recipient.id}::uuid, 'older ' || n, timestamptz '2026-11-01 08:00:00+00' - n * interval '1 minute'
    from generate_series(1, ${OLDER}::int) as n`;
  await db`
    insert into public.messages (recipient_id, body, created_at)
    values (${other.id}::uuid, 'someone else', timestamptz '2026-12-01 12:00:00.123456+00')`;
});

afterAll(async () => {
  await deleteUser(recipient.id);
  await deleteUser(other.id);
  await db.end();
});

async function readAllPages(
  filter: InboxFilter = "all",
): Promise<{ ids: string[]; pages: number }> {
  const ids: string[] = [];
  let cursor: InboxCursor | null = null;
  let pages = 0;
  do {
    const page = await fetchInboxPage(recipient.client, recipient.id, cursor, filter);
    pages += 1;
    ids.push(...page.messages.map((message) => message.id));
    // Round-trip the cursor through the URL form the inbox links use.
    cursor = page.nextCursor ? parseInboxCursor(encodeInboxCursor(page.nextCursor)) : null;
    expect(pages).toBeLessThan(20);
  } while (cursor);
  return { ids, pages };
}

describe("inbox pagination", () => {
  it(`returns every message exactly once when ${TIED} share one timestamp`, async () => {
    const { ids, pages } = await readAllPages();
    const expected = await db<{ id: string }[]>`
      select id from public.messages where recipient_id = ${recipient.id}`;

    expect(ids).toHaveLength(TIED + OLDER);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ids)).toEqual(new Set(expected.map((row) => row.id)));
    expect(pages).toBe(Math.ceil((TIED + OLDER) / INBOX_PAGE_SIZE));
  });

  it("orders by created_at, then id, newest first", async () => {
    const { ids } = await readAllPages();
    const ordered = await db<{ id: string }[]>`
      select id from public.messages where recipient_id = ${recipient.id}
      order by created_at desc, id desc`;
    expect(ids).toEqual(ordered.map((row) => row.id));
  });

  it("keeps microsecond precision in the cursor", async () => {
    const first = await fetchInboxPage(recipient.client, recipient.id);
    expect(first.messages).toHaveLength(INBOX_PAGE_SIZE);
    expect(first.nextCursor?.createdAt).toMatch(/\.123456/);
  });

  it("never returns another recipient's message, even through the cursor", async () => {
    const { ids } = await readAllPages();
    const [theirs] = await db<{ id: string }[]>`
      select id from public.messages where recipient_id = ${other.id}`;
    expect(ids).not.toContain(theirs?.id);

    // Asking for the other recipient's rows directly is still filtered by RLS.
    const foreign = await fetchInboxPage(recipient.client, other.id);
    expect(foreign.messages).toHaveLength(0);
  });

  it("is served by an index on (recipient_id, created_at desc, id desc)", async () => {
    const indexes = await db<{ indexdef: string }[]>`
      select indexdef from pg_indexes
      where schemaname = 'public' and tablename = 'messages'`;
    expect(indexes.map((row) => row.indexdef)).toContainEqual(
      expect.stringMatching(/\(recipient_id, created_at DESC, id DESC\)$/),
    );
  });

  it("lists only unread messages, across pages, when filtered", async () => {
    // Mark every third tied message read so read rows sit inside every page.
    await db`
      update public.messages set read_at = now()
      where id in (
        select id from (
          select id, row_number() over (order by id) as n
          from public.messages where recipient_id = ${recipient.id} and body like 'tied %'
        ) numbered
        where n % 3 = 0
      )`;
    const unread = await db<{ id: string }[]>`
      select id from public.messages
      where recipient_id = ${recipient.id} and read_at is null
      order by created_at desc, id desc`;

    const { ids, pages } = await readAllPages("unread");

    expect(unread.length).toBeLessThan(TIED + OLDER);
    expect(ids).toEqual(unread.map((row) => row.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(pages).toBe(Math.ceil(unread.length / INBOX_PAGE_SIZE));
  });
});
