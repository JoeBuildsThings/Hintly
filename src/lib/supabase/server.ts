import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getClientEnv } from "@/lib/env/client";
import { SESSION_COOKIE_OPTIONS } from "@/lib/security/cookies";

import type { Database } from "./database.types";

/** Cookie adapter for @supabase/ssr backed by Next.js request cookies. */
export async function cookieMethods() {
  const cookieStore = await cookies();
  return {
    getAll() {
      return cookieStore.getAll();
    },
    setAll(cookiesToSet: { name: string; value: string; options: object }[]) {
      try {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      } catch {
        // Server Components cannot set cookies. proxy.ts refreshes sessions,
        // so this is safe to ignore there; Server Actions and Route
        // Handlers can set cookies and do not reach this branch.
      }
    },
  };
}

/**
 * Supabase client acting as the signed-in visitor (or as `anon` when signed
 * out). Every query it makes is subject to Row Level Security. Session
 * cookies are HttpOnly (see lib/security/cookies.ts).
 *
 * Create a new client per request; never store one in module scope.
 */
export async function createSupabaseServerClient() {
  // Read cookies before the environment: cookies() marks the route dynamic,
  // so the build does not try to prerender it without configuration.
  const cookieStore = await cookieMethods();
  const env = getClientEnv();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { cookies: cookieStore, cookieOptions: SESSION_COOKIE_OPTIONS },
  );
}
