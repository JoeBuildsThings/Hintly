import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { getClientEnv } from "@/lib/env/client";
import { SESSION_COOKIE_OPTIONS } from "@/lib/security/cookies";

import type { Database } from "./database.types";

/** Paths that require a signed-in recipient. Pages also check this themselves. */
const PROTECTED_PREFIXES = ["/inbox", "/settings", "/onboarding"];
/** Pages a signed-in recipient has no reason to see. */
const SIGNED_OUT_ONLY = ["/login", "/signup"];

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Refreshes the Supabase session cookie on every request and redirects
 * between signed-in and signed-out areas.
 *
 * This is a convenience, not the authorisation boundary: every protected page
 * and Server Action verifies the user again, and RLS enforces data ownership.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const env = getClientEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions: SESSION_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Do not run code between creating the client and getClaims(): getClaims()
  // verifies the JWT and refreshes an expired session.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!isSignedIn && matchesPrefix(pathname, PROTECTED_PREFIXES)) {
    return redirectPreservingCookies(request, response, "/login", {
      next: `${pathname}${search}`,
    });
  }

  if (isSignedIn && matchesPrefix(pathname, SIGNED_OUT_ONLY)) {
    return redirectPreservingCookies(request, response, "/inbox");
  }

  return response;
}

function redirectPreservingCookies(
  request: NextRequest,
  sessionResponse: NextResponse,
  pathname: string,
  params: Record<string, string> = {},
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = new URLSearchParams(params).toString();
  const redirect = NextResponse.redirect(url);
  for (const cookie of sessionResponse.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}
