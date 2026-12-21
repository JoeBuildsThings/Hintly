import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type TestDatabase, testDatabase } from "./db";
import { anonClient, clientKey, createRecipient, deleteUser, submit } from "./supabase";

/**
 * Catalog-level checks that fail if a future migration widens access, for
 * example by forgetting to revoke Supabase's default EXECUTE grant.
 */

let db: TestDatabase;

beforeAll(() => {
  db = testDatabase();
});

afterAll(async () => {
  await db.end();
});

type FunctionRow = { name: string; secdef: boolean; config: string[] | null };

/** Functions (with argument types, so overloads are distinct) a role may execute. */
async function executableBy(role: string): Promise<string[]> {
  const rows = await db<{ name: string }[]>`
    select n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as name
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and has_function_privilege(${role}, p.oid, 'execute')
    order by 1
  `;
  return rows.map((r) => r.name);
}

describe("function permissions", () => {
  it("lets anonymous and signed-in visitors call only the public profile lookup", async () => {
    expect(await executableBy("anon")).toEqual(["public.get_public_profile(p_username text)"]);
    expect(await executableBy("authenticated")).toEqual([
      "public.get_public_profile(p_username text)",
    ]);
  });

  it("lets the server's secret key call only the reviewed functions", async () => {
    expect(await executableBy("service_role")).toEqual([
      // LEGACY wrapper (expand step); removed by the deferred contract script.
      "public.check_auth_rate_limit(p_action text, p_client_key text)",
      "public.check_auth_rate_limit(p_action text, p_client_key text, p_network_key text, p_account_key text, p_device_key text)",
      "public.get_public_profile(p_username text)",
      "public.record_failed_sign_in(p_account_key text, p_device_key text)",
      "public.record_successful_sign_in(p_account_key text)",
      // LEGACY wrapper (expand step); removed by the deferred contract script.
      "public.submit_anonymous_message(p_username text, p_body text, p_client_key text)",
      "public.submit_anonymous_message(p_username text, p_body text, p_client_key text, p_network_key text, p_pair_key text, p_network_pair_key text)",
    ]);
  });

  it("marks both legacy wrappers as such and keeps them away from API roles", async () => {
    const rows = await db<{ name: string; comment: string | null }[]>`
      select p.oid::regprocedure::text as name, obj_description(p.oid, 'pg_proc') as comment
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.oid::regprocedure::text in (
          'check_auth_rate_limit(text,text)',
          'submit_anonymous_message(text,text,text)'
        )
    `;
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.comment ?? "", row.name).toMatch(/^LEGACY/);
    }
  });

  it("can drop the legacy wrappers with the deferred contract script, leaving the new API intact", async () => {
    const script = readFileSync(
      join(process.cwd(), "supabase/deferred/drop_legacy_rpc_signatures.sql"),
      "utf8",
    );
    await db
      .begin(async (tx) => {
        await tx.unsafe(script);
        const [row] = await tx<{ functions: string[] }[]>`
          select array_agg(p.oid::regprocedure::text order by 1) as functions
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public'
            and p.proname in ('check_auth_rate_limit', 'submit_anonymous_message')
        `;
        expect(row?.functions).toEqual([
          "check_auth_rate_limit(text,text,text,text,text)",
          "submit_anonymous_message(text,text,text,text,text,text)",
        ]);
        throw new Error("rollback");
      })
      .catch((error: unknown) => {
        if (!(error instanceof Error) || error.message !== "rollback") {
          throw error;
        }
      });
  });

  it("pins an empty search_path on every function in public and private", async () => {
    const rows = await db<FunctionRow[]>`
      select n.nspname || '.' || p.proname as name, p.prosecdef as secdef, p.proconfig as config
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private')
    `;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.config ?? [], row.name).toContain('search_path=""');
    }
  });

  it("keeps the private schema unreachable for API roles", async () => {
    const rows = await db<{ role: string; usage: boolean }[]>`
      select r as role, has_schema_privilege(r, 'private', 'usage') as usage
      from unnest(array['anon', 'authenticated', 'service_role']) as r
    `;
    expect(rows.every((r) => !r.usage)).toBe(true);
  });
});

describe("table permissions", () => {
  it("enables row level security on every table in public and private", async () => {
    const rows = await db<{ name: string; rls: boolean }[]>`
      select n.nspname || '.' || c.relname as name, c.relrowsecurity as rls
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and n.nspname in ('public', 'private')
    `;
    expect(rows.map((r) => r.name).sort()).toEqual([
      "private.rate_limit_counters",
      "private.retired_usernames",
      "public.messages",
      "public.profiles",
    ]);
    expect(rows.every((r) => r.rls)).toBe(true);
  });

  it("grants table privileges only to signed-in users, and only what the app uses", async () => {
    const rows = await db<{ grant: string }[]>`
      select table_schema || '.' || table_name || ' ' || grantee || ' ' || privilege_type as grant
      from information_schema.role_table_grants
      where table_schema in ('public', 'private')
        and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
      order by 1
    `;
    expect(rows.map((r) => r.grant)).toEqual([
      "public.messages authenticated DELETE",
      "public.messages authenticated SELECT",
      "public.profiles authenticated SELECT",
    ]);
  });

  it("gives new tables in public no API access by default", async () => {
    await db
      .begin(async (tx) => {
        await tx`create table public.default_privilege_probe (id int)`;
        const [row] = await tx<{ anon: boolean; authenticated: boolean; service: boolean }[]>`
          select
            has_table_privilege('anon', 'public.default_privilege_probe', 'select') as anon,
            has_table_privilege('authenticated', 'public.default_privilege_probe', 'select') as authenticated,
            has_table_privilege('service_role', 'public.default_privilege_probe', 'select') as service
        `;
        expect(row).toEqual({ anon: false, authenticated: false, service: false });
        throw new Error("rollback");
      })
      .catch((error: unknown) => {
        if (!(error instanceof Error) || error.message !== "rollback") {
          throw error;
        }
      });
  });
});

describe("through the Data API", () => {
  it("does not expose the rate-limit counters to any key", async () => {
    const url = process.env.SUPABASE_TEST_URL ?? "";
    for (const key of [
      process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? "",
      process.env.SUPABASE_TEST_SECRET_KEY ?? "",
    ]) {
      const response = await fetch(`${url}/rest/v1/rate_limit_counters?select=*`, {
        headers: { apikey: key, "Accept-Profile": "private" },
      });
      expect(response.ok).toBe(false);
      // Nor is the private schema reachable by naming a function in it.
      const rpc = await fetch(`${url}/rest/v1/rpc/prune_rate_limit_counters`, {
        method: "POST",
        headers: { apikey: key, "Content-Profile": "private", "Content-Type": "application/json" },
        body: "{}",
      });
      expect(rpc.ok).toBe(false);
    }
    // And the public schema has no such table.
    const { error } = await anonClient()
      .from("rate_limit_counters" as "messages")
      .select("*");
    expect(error).not.toBeNull();
  });

  it("never reveals another recipient's messages, even by count", async () => {
    const alice = await createRecipient();
    const bob = await createRecipient();
    try {
      expect((await submit(bob.username, `for bob ${clientKey()}`)).data).toBe("sent");
      const { count, data } = await alice.client
        .from("messages")
        .select("id, recipient_id", { count: "exact" })
        .eq("recipient_id", bob.id);
      expect(count).toBe(0);
      expect(data).toEqual([]);
    } finally {
      await deleteUser(alice.id);
      await deleteUser(bob.id);
    }
  });
});
