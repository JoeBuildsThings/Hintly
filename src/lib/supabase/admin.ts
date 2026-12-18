import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getClientEnv } from "@/lib/env/client";
import { requireServerEnv } from "@/lib/env/server";

import type { Database } from "./database.types";

/**
 * Privileged Supabase client using the secret (service-role) key.
 *
 * The database grants this role no table privileges. It may only execute
 * `submit_anonymous_message` and `check_auth_rate_limit`, which validate their own
 * input. Do not widen those grants to make another feature work: add a new,
 * narrowly scoped database function and review it instead.
 */
export function createSupabaseAdminClient() {
  return createClient<Database>(
    getClientEnv().NEXT_PUBLIC_SUPABASE_URL,
    requireServerEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}
