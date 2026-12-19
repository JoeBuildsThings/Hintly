import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { deriveAccountKey, deriveSenderKeys } from "@/lib/security/client-key";

import { type TestDatabase, testDatabase } from "./db";
import {
  type TestUser,
  clientKey,
  createRecipient,
  deleteUser,
  pairKeysFor,
  senderKeys,
  serviceClient,
  submit,
} from "./supabase";

type Recipient = TestUser & { username: string };

const SECRET = "integration-test-secret-0123456789abcdef";

let db: TestDatabase;
const created: Recipient[] = [];

async function recipient(): Promise<Recipient> {
  const r = await createRecipient();
  created.push(r);
  return r;
}

/** Sets hits for a bucket's current window (offset 0) or an earlier one. */
async function seed(bucket: string, windowSeconds: number, hits: number, windowsAgo = 0) {
  await db`
    insert into private.rate_limit_counters (bucket, window_start, hits, expires_at)
    select ${bucket}, w, ${hits}, w + make_interval(secs => 2 * ${windowSeconds}::int)
    from (
      select to_timestamp(
        (floor(extract(epoch from now()) / ${windowSeconds}::int) - ${windowsAgo}::int) * ${windowSeconds}::int
      ) as w
    ) as t
    on conflict (bucket, window_start) do update set hits = excluded.hits
  `;
}

async function storedCount(r: Recipient): Promise<number> {
  const { count, error } = await r.client
    .from("messages")
    .select("id", { count: "exact", head: true });
  expect(error).toBeNull();
  return count ?? 0;
}

/** Runs tasks with bounded concurrency, preserving result order. */
async function inParallel<T>(tasks: (() => Promise<T>)[], concurrency = 20): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < tasks.length) {
        const index = next++;
        results[index] = await (tasks[index] as () => Promise<T>)();
      }
    }),
  );
  return results;
}

function tally(values: (string | null)[]): Record<string, number> {
  return values.reduce<Record<string, number>>((acc, value) => {
    const key = value ?? "null";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

beforeAll(() => {
  db = testDatabase();
});

afterAll(async () => {
  await Promise.all(created.map((r) => deleteUser(r.id)));
  await db.end();
});

describe("one sender", () => {
  it("is held to their own allowance across recipients (5 per minute)", async () => {
    const targets = await Promise.all(Array.from({ length: 6 }, () => recipient()));
    const keys = senderKeys();
    const results: (string | null)[] = [];
    for (const target of targets) {
      results.push((await submit(target.username, "hello", keys)).data);
    }
    expect(results).toEqual(["sent", "sent", "sent", "sent", "sent", "rate_limited"]);
    expect(await storedCount(targets[5] as Recipient)).toBe(0);
  });

  it("exhausting their hourly allowance blocks them everywhere but nobody else", async () => {
    const target = await recipient();
    const keys = senderKeys();
    await seed(`send:client:${keys.client}:3600`, 3600, 30);

    expect((await submit(target.username, "over the hour", keys)).data).toBe("rate_limited");
    expect((await submit(target.username, "someone else")).data).toBe("sent");
    expect(await storedCount(target)).toBe(1);
  });

  it("can send a recipient at most 3 messages in 10 minutes", async () => {
    const target = await recipient();
    const keys = senderKeys();
    const results: (string | null)[] = [];
    for (let i = 0; i < 4; i += 1) {
      results.push((await submit(target.username, `again ${i}`, keys)).data);
    }
    expect(results).toEqual(["sent", "sent", "sent", "rate_limited"]);
    expect(await storedCount(target)).toBe(3);

    // The same sender can still reach a different recipient.
    const other = await recipient();
    expect((await submit(other.username, "elsewhere", keys)).data).toBe("sent");
  });

  it("can send a recipient at most 10 messages a day", async () => {
    const target = await recipient();
    const keys = senderKeys();
    await seed(
      `pair:c:${pairKeysFor(keys, target.username).pair.slice(0, 6)}:${target.id}:86400`,
      86400,
      10,
    );
    expect((await submit(target.username, "eleventh today", keys)).data).toBe("rate_limited");
  });

  it("counts probes of unknown usernames against their allowance", async () => {
    const keys = senderKeys();
    for (let i = 0; i < 5; i += 1) {
      expect((await submit(`probe_${i}_nobody`, "x", keys)).data).toBe("not_found");
    }
    const target = await recipient();
    expect((await submit(target.username, "after probing", keys)).data).toBe("rate_limited");
  });
});

describe("address rotation", () => {
  it("treats every address in one IPv6 /64 as the same sender", async () => {
    const target = await recipient();
    const addresses = [
      "2001:db8:1:2::a",
      "2001:db8:1:2::b",
      "2001:db8:1:2:ffff::1",
      "2001:db8:1:2::c",
    ];
    const results: (string | null)[] = [];
    for (const address of addresses) {
      const keys = deriveSenderKeys(
        new Headers({ "x-real-ip": address }),
        `${SECRET}-${target.id}`,
      );
      results.push(
        (
          await submit(target.username, address, {
            client: keys.clientKey,
            network: keys.networkKey,
          })
        ).data,
      );
    }
    expect(results).toEqual(["sent", "sent", "sent", "rate_limited"]);
  });

  it("limits a recipient to 10 messages an hour from one network, however many addresses", async () => {
    const target = await recipient();
    const network = clientKey();
    const results: (string | null)[] = [];
    for (let i = 0; i < 11; i += 1) {
      results.push(
        (await submit(target.username, `rotating ${i}`, { client: clientKey(), network })).data,
      );
    }
    expect(results.slice(0, 10).every((r) => r === "sent")).toBe(true);
    expect(results[10]).toBe("rate_limited");

    // Senders on other networks are unaffected.
    expect((await submit(target.username, "different network")).data).toBe("sent");
  });

  it("limits a network to 120 messages an hour across all recipients", async () => {
    const target = await recipient();
    const network = clientKey();
    await seed(`send:network:${network}:3600`, 3600, 120);
    expect(
      (await submit(target.username, "busy network", { client: clientKey(), network })).data,
    ).toBe("rate_limited");
  });
});

describe("many senders, one recipient", () => {
  it("accepts messages from many independent senders", async () => {
    const target = await recipient();
    const results = await inParallel(
      Array.from({ length: 30 }, (_, i) => () => submit(target.username, `fan ${i}`)),
    );
    expect(tally(results.map((r) => r.data))).toEqual({ sent: 30 });
    expect(await storedCount(target)).toBe(30);
  });

  it("tightens per-sender limits once a recipient is under pressure", async () => {
    const target = await recipient();
    const before = senderKeys();
    expect((await submit(target.username, "before pressure 1", before)).data).toBe("sent");
    expect((await submit(target.username, "before pressure 2", before)).data).toBe("sent");

    // 48 more independent senders take the recipient to 50 accepted this hour.
    const flood = await inParallel(
      Array.from({ length: 48 }, (_, i) => () => submit(target.username, `crowd ${i}`)),
    );
    expect(tally(flood.map((r) => r.data))).toEqual({ sent: 48 });

    // Under pressure a sender gets 1 message an hour to this recipient, so the
    // earlier sender (2 already) and a new sender's second message are refused.
    expect((await submit(target.username, "before pressure 3", before)).data).toBe("rate_limited");
    const fresh = senderKeys();
    expect((await submit(target.username, "fresh 1", fresh)).data).toBe("sent");
    expect((await submit(target.username, "fresh 2", fresh)).data).toBe("rate_limited");

    // And a network gets 3 an hour, however many addresses it rotates through.
    const network = clientKey();
    const rotating: (string | null)[] = [];
    for (let i = 0; i < 4; i += 1) {
      rotating.push(
        (await submit(target.username, `net ${i}`, { client: clientKey(), network })).data,
      );
    }
    expect(rotating).toEqual(["sent", "sent", "sent", "rate_limited"]);
  });

  it("caps a coordinated group at exactly 200 accepted messages an hour, even concurrently", async () => {
    const target = await recipient();
    const results = await inParallel(
      Array.from({ length: 230 }, (_, i) => () => submit(target.username, `coordinated ${i}`)),
      25,
    );
    expect(results.every((r) => r.error === null)).toBe(true);
    expect(tally(results.map((r) => r.data))).toEqual({ sent: 200, rate_limited: 30 });
    expect(await storedCount(target)).toBe(200);

    // Rejected attempts did not inflate the recipient counter past the limit.
    const [row] = await db<{ hits: number }[]>`
      select hits from private.rate_limit_counters
      where bucket = ${`recv:${target.id}:3600`}
      order by window_start desc limit 1
    `;
    expect(row?.hits).toBe(200);

    // Other recipients are unaffected.
    const other = await recipient();
    expect((await submit(other.username, "still works")).data).toBe("sent");
  });
});

describe("concurrency", () => {
  it("lets exactly 3 of 10 simultaneous messages from one sender through to one recipient", async () => {
    const target = await recipient();
    const keys = senderKeys();
    const results = await inParallel(
      Array.from({ length: 10 }, (_, i) => () => submit(target.username, `race ${i}`, keys)),
      10,
    );
    expect(tally(results.map((r) => r.data))).toEqual({ sent: 3, rate_limited: 7 });
    expect(await storedCount(target)).toBe(3);
  });

  it("accepts nothing after a pause commits, even if the pause was in flight", async () => {
    const target = await recipient();
    let resolveHeld: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      resolveHeld = resolve;
    });
    let resolvePid: (pid: number) => void = () => {};
    const pausePid = new Promise<number>((resolve) => {
      resolvePid = resolve;
    });

    // Transaction A pauses the inbox and holds its row lock.
    const pause = db.begin(async (tx) => {
      await tx`update public.profiles set accepting_messages = false where id = ${target.id}`;
      const [row] = await tx<{ pid: number }[]>`select pg_backend_pid() as pid`;
      resolvePid(row?.pid ?? -1);
      await held;
    });
    const pid = await pausePid;

    const pending = submit(target.username, "racing the pause");

    // Prove the submission is genuinely blocked on A's lock (not merely slow)
    // before letting A commit.
    let blocked = false;
    for (let i = 0; i < 100 && !blocked; i += 1) {
      const rows = await db<{ waiting: number }[]>`
        select count(*)::int as waiting from pg_stat_activity
        where ${pid}::int = any(pg_blocking_pids(pid)) and wait_event_type = 'Lock'
      `;
      blocked = (rows[0]?.waiting ?? 0) > 0;
      if (!blocked) {
        await new Promise((r) => setTimeout(r, 50));
      }
    }
    expect(blocked).toBe(true);

    resolveHeld();
    await pause;

    expect((await pending).data).toBe("paused");
    expect(await storedCount(target)).toBe(0);
  });
});

describe("paused recipients", () => {
  it("refuses messages without using up the recipient's allowance", async () => {
    const target = await recipient();
    await target.client.from("profiles").update({ accepting_messages: false }).eq("id", target.id);
    for (let i = 0; i < 3; i += 1) {
      expect((await submit(target.username, `paused ${i}`)).data).toBe("paused");
    }
    const [row] = await db<{ count: number }[]>`
      select count(*)::int as count from private.rate_limit_counters
      where bucket like ${`recv:${target.id}:%`}
    `;
    expect(row?.count).toBe(0);
  });
});

describe("authentication limits", () => {
  async function check(
    action: string,
    keys: { client: string; network: string },
    account: string,
    device?: string,
  ) {
    const { data, error } = await serviceClient().rpc("check_auth_rate_limit", {
      p_action: action,
      p_client_key: keys.client,
      p_network_key: keys.network,
      p_account_key: account,
      ...(device ? { p_device_key: device } : {}),
    });
    expect(error).toBeNull();
    return data;
  }

  async function fail(account: string, device?: string, times = 1) {
    for (let i = 0; i < times; i += 1) {
      const { error } = await serviceClient().rpc("record_failed_sign_in", {
        p_account_key: account,
        ...(device ? { p_device_key: device } : {}),
      });
      expect(error).toBeNull();
    }
  }

  async function hits(bucketPrefix: string): Promise<number> {
    const [row] = await db<{ hits: number }[]>`
      select coalesce(sum(hits), 0)::int as hits from private.rate_limit_counters
      where bucket like ${`${bucketPrefix}%`}
    `;
    return row?.hits ?? 0;
  }

  it("allows 10 sign-in attempts per 15 minutes per address, device or not", async () => {
    const keys = senderKeys();
    const device = clientKey();
    const results: (boolean | null)[] = [];
    for (let i = 0; i < 11; i += 1) {
      results.push(await check("sign_in", keys, clientKey(), device));
    }
    expect(results.slice(0, 10).every(Boolean)).toBe(true);
    expect(results[10]).toBe(false);
  });

  it("refuses unknown browsers after 10 failed passwords for an account, from any address", async () => {
    const account = clientKey();
    await fail(account, undefined, 10);
    expect(await check("sign_in", senderKeys(), account)).toBe(false);
    expect(await check("sign_in", senderKeys(), clientKey())).toBe(true);
  });

  it("does not let refused attempts renew an account's throttle", async () => {
    // The attack from audit finding C2: hammer someone's email from rotating
    // addresses. Only passwords Supabase actually rejected are counted.
    const account = clientKey();
    await fail(account, undefined, 10);
    for (let i = 0; i < 30; i += 1) {
      expect(await check("sign_in", senderKeys(), account)).toBe(false);
    }
    expect(await hits(`auth:sign_in_failed:account:${account}:`)).toBe(10);
    expect(await hits(`auth:sign_in:account:${account}`)).toBe(0);
  });

  it("lets the owner's known device sign in while the account is under attack", async () => {
    const account = clientKey();
    await fail(account, undefined, 25);
    const ownDevice = clientKey();
    expect(await check("sign_in", senderKeys(), account, ownDevice)).toBe(true);
  });

  it("limits each known device to 5 failed passwords, then treats it as unknown", async () => {
    const account = clientKey();
    const device = clientKey();
    await fail(account, device, 5);
    expect(await check("sign_in", senderKeys(), account, device)).toBe(true); // account at 5 < 10
    await fail(account, undefined, 5);
    expect(await check("sign_in", senderKeys(), account, device)).toBe(false);
    expect(await check("sign_in", senderKeys(), account, clientKey())).toBe(true);
  });

  it("clears an account's failures after a successful sign-in", async () => {
    const account = clientKey();
    await fail(account, undefined, 10);
    expect(await check("sign_in", senderKeys(), account)).toBe(false);
    const { error } = await serviceClient().rpc("record_successful_sign_in", {
      p_account_key: account,
    });
    expect(error).toBeNull();
    expect(await hits(`auth:sign_in_failed:account:${account}:`)).toBe(0);
    expect(await check("sign_in", senderKeys(), account)).toBe(true);
  });

  it("keeps password recovery available while sign-in is throttled", async () => {
    const account = deriveAccountKey(`victim-${clientKey()}@example.test`, SECRET);
    await fail(account, undefined, 50);
    expect(await check("sign_in", senderKeys(), account)).toBe(false);
    expect(await check("password_reset", senderKeys(), account)).toBe(true);
  });

  it("limits reset emails per account without letting refused requests extend the limit", async () => {
    const account = deriveAccountKey(`  Victim-${clientKey()}@Example.test `, SECRET);
    const results: (boolean | null)[] = [];
    for (let i = 0; i < 20; i += 1) {
      results.push(await check("password_reset", senderKeys(), account));
    }
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(results.slice(0, 5).every(Boolean)).toBe(true);
    // Only the 5 emails actually allowed are counted, so the limit lifts on schedule.
    expect(await hits(`auth:password_reset:account:${account}:`)).toBe(5);
    expect(await check("password_reset", senderKeys(), clientKey())).toBe(true);
  });

  it("rejects unknown actions and malformed keys", async () => {
    const unknown = await serviceClient().rpc("check_auth_rate_limit", {
      p_action: "delete_everything",
      p_client_key: clientKey(),
      p_network_key: clientKey(),
      p_account_key: clientKey(),
    });
    expect(unknown.error?.code).toBe("22023");
    const malformed = await serviceClient().rpc("check_auth_rate_limit", {
      p_action: "sign_in",
      p_client_key: clientKey(),
      p_network_key: clientKey(),
      p_account_key: "short",
    });
    expect(malformed.error?.code).toBe("22023");
    const badDevice = await serviceClient().rpc("check_auth_rate_limit", {
      p_action: "sign_in",
      p_client_key: clientKey(),
      p_network_key: clientKey(),
      p_account_key: clientKey(),
      p_device_key: "short",
    });
    expect(badDevice.error?.code).toBe("22023");
  });
});

describe("sender and recipient privacy", () => {
  it("stores only a 24-bit, per-recipient tag for sender-recipient pairs", async () => {
    const a = await recipient();
    const b = await recipient();
    const keys = senderKeys();
    expect((await submit(a.username, "to a", keys)).data).toBe("sent");
    expect((await submit(b.username, "to b", keys)).data).toBe("sent");

    const pairRows = await db<{ bucket: string }[]>`
      select bucket from private.rate_limit_counters
      where bucket like 'pair:%' and (bucket like ${`%:${a.id}:%`} or bucket like ${`%:${b.id}:%`})
    `;
    expect(pairRows.length).toBeGreaterThan(0);
    const tags = new Map<string, Set<string>>();
    for (const { bucket } of pairRows) {
      const [, kind, tag, recipientId] = bucket.split(":");
      expect(tag).toMatch(/^[0-9a-f]{6}$/);
      expect(bucket).not.toContain(keys.client);
      expect(bucket).not.toContain(keys.network);
      expect(bucket).not.toContain(keys.client.slice(0, 6));
      const id = `${kind}:${recipientId}`;
      tags.set(id, (tags.get(id) ?? new Set()).add(tag ?? ""));
    }
    // The same sender gets unrelated tags at different recipients.
    const forA = pairKeysFor(keys, a.username).pair.slice(0, 6);
    const forB = pairKeysFor(keys, b.username).pair.slice(0, 6);
    expect(tags.get(`c:${a.id}`)).toEqual(new Set([forA]));
    expect(tags.get(`c:${b.id}`)).toEqual(new Set([forB]));

    // No stored row names both the sender and a recipient.
    const linked = await db<{ bucket: string }[]>`
      select bucket from private.rate_limit_counters
      where position(${keys.client} in bucket) > 0
        and (position(${a.id} in bucket) > 0 or position(${b.id} in bucket) > 0)
    `;
    expect(linked).toEqual([]);
  });

  it("keeps pair counters for at most 48 hours", async () => {
    const target = await recipient();
    expect((await submit(target.username, "retention")).data).toBe("sent");
    const [row] = await db<{ longest: number }[]>`
      select max(extract(epoch from expires_at - now()))::float as longest
      from private.rate_limit_counters where bucket like ${`pair:%:${target.id}:%`}
    `;
    expect(row?.longest).toBeLessThanOrEqual(48 * 3600);
    expect(row?.longest).toBeGreaterThan(0);
  });

  it("refuses malformed pair keys", async () => {
    const target = await recipient();
    const { error } = await serviceClient().rpc("submit_anonymous_message", {
      p_username: target.username,
      p_body: "hello",
      p_client_key: clientKey(),
      p_network_key: clientKey(),
      p_pair_key: "short",
      p_network_pair_key: clientKey(),
    });
    expect(error).not.toBeNull();
  });
});

describe("legacy RPC signatures (expand step)", () => {
  it("still accepts submissions from the previous application", async () => {
    const target = await recipient();
    const { data, error } = await serviceClient().rpc("submit_anonymous_message", {
      p_username: target.username,
      p_body: "from the old app",
      p_client_key: clientKey(),
    });
    expect(error).toBeNull();
    expect(data).toBe("sent");
    expect(await storedCount(target)).toBe(1);
  });

  it("keeps the old app's limits in force through the wrapper", async () => {
    const target = await recipient();
    const client = clientKey();
    const results: (string | null)[] = [];
    for (let i = 0; i < 4; i += 1) {
      const { data } = await serviceClient().rpc("submit_anonymous_message", {
        p_username: target.username,
        p_body: `old ${i}`,
        p_client_key: client,
      });
      results.push(data);
    }
    expect(results).toEqual(["sent", "sent", "sent", "rate_limited"]);
  });

  it("still answers the previous application's auth checks", async () => {
    const client = clientKey();
    const results: (boolean | null)[] = [];
    for (let i = 0; i < 11; i += 1) {
      const { data, error } = await serviceClient().rpc("check_auth_rate_limit", {
        p_action: "sign_in",
        p_client_key: client,
      });
      expect(error).toBeNull();
      results.push(data);
    }
    expect(results.slice(0, 10).every(Boolean)).toBe(true);
    expect(results[10]).toBe(false);
  });
});

describe("expiry and cleanup", () => {
  it("weights the previous window by its remaining overlap", async () => {
    const bucket = `test:sliding:${clientKey()}`;
    await seed(bucket, 3600, 40, 1);
    await seed(bucket, 3600, 5, 0);
    const [row] = await db<{ usage: number; expected: number }[]>`
      select
        private.rate_limit_usage(${bucket}, 3600) as usage,
        5 + 40 * (1 - (extract(epoch from now()) - floor(extract(epoch from now()) / 3600) * 3600) / 3600) as expected
    `;
    expect(row?.usage).toBeCloseTo(Number(row?.expected), 6);
  });

  it("ignores windows older than the previous one", async () => {
    const bucket = `test:stale:${clientKey()}`;
    await seed(bucket, 60, 1_000, 2);
    const [row] = await db<{ allowed: boolean }[]>`
      select private.consume_rate_limit(${bucket}, 1, 60) as allowed
    `;
    expect(row?.allowed).toBe(true);
  });

  it("prunes only expired counters, in batches", async () => {
    const prefix = `test:prune:${clientKey()}`;
    await db`
      insert into private.rate_limit_counters (bucket, window_start, hits, expires_at)
      select ${prefix} || ':' || g, now() - interval '3 days', 1, now() - interval '1 second'
      from generate_series(1, 7) as g
    `;
    await db`
      insert into private.rate_limit_counters (bucket, window_start, hits, expires_at)
      values (${`${prefix}:live`}, now(), 1, now() + interval '1 hour')
    `;
    // One batch deletes exactly one batch's worth (at least 7 rows are due).
    const [single] = await db<{ deleted: string }[]>`
      select private.prune_rate_limit_counters(3, 1) as deleted
    `;
    expect(Number(single?.deleted)).toBe(3);
    // Then batches repeat until nothing is due. The cap is high so expired
    // rows left by earlier runs can never exhaust it before ours are reached.
    const [pruned] = await db<{ deleted: string }[]>`
      select private.prune_rate_limit_counters(3, 1000000) as deleted
    `;
    expect(Number(pruned?.deleted)).toBeGreaterThanOrEqual(4);
    const remaining = await db<{ bucket: string }[]>`
      select bucket from private.rate_limit_counters where bucket like ${`${prefix}:%`}
    `;
    expect(remaining.map((r) => r.bucket)).toEqual([`${prefix}:live`]);
  });

  it("gives every new counter an expiry two windows after it starts", async () => {
    const bucket = `test:expiry:${clientKey()}`;
    await db`select private.consume_rate_limit(${bucket}, 5, 600)`;
    const [row] = await db<{ ok: boolean }[]>`
      select expires_at = window_start + interval '1200 seconds' as ok
      from private.rate_limit_counters where bucket = ${bucket}
    `;
    expect(row?.ok).toBe(true);
  });
});
