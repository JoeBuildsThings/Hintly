import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { deleteUser, serviceClient } from "./supabase";

/**
 * Supabase Auth must itself refuse to change a password from an ordinary
 * session (audit finding C5): a stolen access token can call Auth directly
 * and skip every check in the app. These tests need
 * `secure_password_change` and `require_current_password` enabled, as in
 * supabase/config.jsonc and docs/DEPLOYMENT.md.
 */

const url = process.env.SUPABASE_TEST_URL ?? "";
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? "";
const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const created: string[] = [];

function freshClient() {
  return createClient<Database>(url, publishableKey, { auth: noSession });
}

async function confirmedUser() {
  const email = `pw-${randomUUID()}@example.test`;
  const password = `old-${randomUUID()}`;
  const { data, error } = await serviceClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw error ?? new Error("no user");
  }
  created.push(data.user.id);
  return { email, password };
}

afterAll(async () => {
  await Promise.all(created.map((id) => deleteUser(id)));
});

describe("password changes at Supabase Auth", () => {
  it("refuses a new password from a password session without the current password", async () => {
    const { email, password } = await confirmedUser();
    const client = freshClient();
    expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();

    const { error } = await client.auth.updateUser({ password: `new-${randomUUID()}` });
    expect(error).not.toBeNull();

    // The old password still works, so nothing changed.
    expect((await freshClient().auth.signInWithPassword({ email, password })).error).toBeNull();
  });

  it("allows it from a session created by a recovery link", async () => {
    const { email, password } = await confirmedUser();
    const link = await serviceClient().auth.admin.generateLink({ type: "recovery", email });
    expect(link.error).toBeNull();
    const tokenHash = link.data.properties?.hashed_token ?? "";

    const client = freshClient();
    const verified = await client.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
    expect(verified.error).toBeNull();
    const next = `new-${randomUUID()}`;
    expect((await client.auth.updateUser({ password: next })).error).toBeNull();

    expect((await freshClient().auth.signInWithPassword({ email, password })).error).not.toBeNull();
    expect(
      (await freshClient().auth.signInWithPassword({ email, password: next })).error,
    ).toBeNull();
  });

  it("does not accept a recovery link twice", async () => {
    const { email } = await confirmedUser();
    const link = await serviceClient().auth.admin.generateLink({ type: "recovery", email });
    const tokenHash = link.data.properties?.hashed_token ?? "";
    expect(
      (await freshClient().auth.verifyOtp({ token_hash: tokenHash, type: "recovery" })).error,
    ).toBeNull();
    expect(
      (await freshClient().auth.verifyOtp({ token_hash: tokenHash, type: "recovery" })).error,
    ).not.toBeNull();
  });
});
