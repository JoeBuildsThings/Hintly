import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import type { InboxCursor } from "./inbox-cursor";
import type { InboxFilter } from "./inbox-filter";

export const INBOX_PAGE_SIZE = 30;

export type InboxMessage = {
  id: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

export type InboxPage = { messages: InboxMessage[]; nextCursor: InboxCursor | null };

type Row = { id: string; body: string; created_at: string; read_at: string | null };

export function toInboxMessage(row: Row): InboxMessage {
  return { id: row.id, body: row.body, createdAt: row.created_at, readAt: row.read_at };
}

/**
 * Newest-first page of a recipient's messages, with stable keyset pagination.
 *
 * Rows are ordered by (created_at DESC, id DESC), and the next page holds
 * rows strictly after the cursor in that order:
 *   created_at < cursor.created_at
 *   OR (created_at = cursor.created_at AND id < cursor.id)
 * so messages sharing a timestamp at a page boundary are neither skipped nor
 * repeated.
 *
 * `client` must be a user-scoped client: RLS restricts rows to the signed-in
 * recipient, and the explicit recipient filter keeps the plan on the
 * (recipient_id, created_at) index. The cursor must come from
 * parseInboxCursor, which validates both parts; they are also quoted here.
 * The "unread" filter keeps only rows with no read_at, which the partial
 * unread index serves.
 */
export async function fetchInboxPage(
  client: SupabaseClient<Database>,
  recipientId: string,
  cursor?: InboxCursor | null,
  filter: InboxFilter = "all",
): Promise<InboxPage> {
  let query = client
    .from("messages")
    .select("id, body, created_at, read_at")
    .eq("recipient_id", recipientId);
  if (filter === "unread") {
    query = query.is("read_at", null);
  }
  query = query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(INBOX_PAGE_SIZE + 1);
  if (cursor) {
    const at = `"${cursor.createdAt}"`;
    const id = `"${cursor.id}"`;
    query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${id})`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Could not load messages (${error.code})`);
  }
  const rows = data ?? [];
  const page = rows.slice(0, INBOX_PAGE_SIZE).map(toInboxMessage);
  const last = page.at(-1);
  const hasMore = rows.length > INBOX_PAGE_SIZE;
  return {
    messages: page,
    nextCursor: hasMore && last ? { createdAt: last.createdAt, id: last.id } : null,
  };
}
