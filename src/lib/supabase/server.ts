import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getClientEnv } from "@/lib/env/client";

import type { Database } from "./database.types";

/**
 * Supabase client acting as the signed-in visitor (or as `anon` when signed
 * out). Every query it makes is subject to Row Level Security.
 *
 * Create a new client per request; never store one in module scope.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const env = getClientEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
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
      },
    },
  );
}
