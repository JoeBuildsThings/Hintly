/**
 * Cookie names and attributes shared by the server and proxy.
 *
 * Hintly has no browser Supabase client, so no script ever needs to read the
 * session. Every cookie is therefore HttpOnly: a script injected into a page
 * cannot read the session or the security cookies below.
 */

const production = process.env.NODE_ENV === "production";

/**
 * `__Host-` makes the browser refuse the cookie unless it is Secure, has
 * Path=/ and no Domain, so a sibling subdomain cannot set or overwrite it.
 * Browsers require HTTPS for that (localhost counts), so development servers
 * use the bare name.
 */
function hostOnly(name: string): string {
  return production ? `__Host-${name}` : name;
}

export const COOKIE_NAMES = {
  device: hostOnly("hintly-device"),
  signupBinding: hostOnly("hintly-signup"),
  recoveryGrant: hostOnly("hintly-recovery"),
} as const;

/** Attributes for Supabase session cookies (merged into @supabase/ssr's). */
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: production,
  sameSite: "lax",
  path: "/",
} as const;

export function securityCookieOptions(maxAgeSeconds: number, sameSite: "lax" | "strict" = "lax") {
  return {
    httpOnly: true,
    secure: production,
    sameSite,
    path: "/",
    maxAge: maxAgeSeconds,
  } as const;
}
