import { randomBytes, randomUUID } from "node:crypto";

import { type SupabaseClient, createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

export type Client = SupabaseClient<Database>;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. Start Supabase locally and export the variables listed in docs/DEVELOPMENT.md.`,
    );
  }
  return value;
}

const url = requireEnv("SUPABASE_TEST_URL");
const publishableKey = requireEnv("SUPABASE_TEST_PUBLISHABLE_KEY");
const secretKey = requireEnv("SUPABASE_TEST_SECRET_KEY");

const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/** Unauthenticated visitor (the `anon` role). */
export function anonClient(): Client {
  return createClient<Database>(url, publishableKey, { auth: noSession });
}

/** The server's privileged client (the `service_role`). */
export function serviceClient(): Client {
  return createClient<Database>(url, secretKey, { auth: noSession });
}

export type TestUser = { id: string; email: string; client: Client };

/** Creates a confirmed user and returns a client signed in as that user. */
export async function createSignedInUser(): Promise<TestUser> {
  const email = `rls-${randomUUID()}@example.test`;
  const password = `pw-${randomUUID()}`;
  const { data, error } = await serviceClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw error ?? new Error("createUser returned no user");
  }
  const client = createClient<Database>(url, publishableKey, { auth: noSession });
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) {
    throw signIn.error;
  }
  return { id: data.user.id, email, client };
}

export async function deleteUser(id: string): Promise<void> {
  await serviceClient().auth.admin.deleteUser(id);
}

export function uniqueUsername(): string {
  return `t_${randomBytes(6).toString("hex")}`;
}

/** A fresh rate-limit key, so tests do not share buckets. */
export function clientKey(): string {
  return randomBytes(32).toString("hex");
}

export async function createProfileFor(
  user: TestUser,
  username = uniqueUsername(),
): Promise<string> {
  const { error } = await user.client.from("profiles").insert({ id: user.id, username });
  if (error) {
    throw error;
  }
  return username;
}
