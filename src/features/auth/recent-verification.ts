/** How long after following an email link a password change is allowed. */
export const PASSWORD_CHANGE_WINDOW_SECONDS = 15 * 60;

type AmrEntry = { method?: unknown; timestamp?: unknown };

/**
 * Latest time (Unix seconds) the session proved control of the email address
 * by following a one-time link. Supabase records recovery and confirmation
 * links as the "otp" authentication method in the JWT `amr` claim.
 */
export function lastEmailLinkAt(amr: unknown): number | null {
  if (!Array.isArray(amr)) {
    return null;
  }
  let latest: number | null = null;
  for (const entry of amr as AmrEntry[]) {
    if (entry?.method === "otp" && typeof entry.timestamp === "number") {
      latest = latest === null ? entry.timestamp : Math.max(latest, entry.timestamp);
    }
  }
  return latest;
}

/**
 * A password may be set without the current password only shortly after the
 * session followed an email link. A stolen or left-open session therefore
 * cannot silently take over the account by changing its password.
 */
export function canSetPasswordWithoutCurrent(amr: unknown, nowSeconds: number): boolean {
  const at = lastEmailLinkAt(amr);
  return at !== null && nowSeconds - at >= -60 && nowSeconds - at <= PASSWORD_CHANGE_WINDOW_SECONDS;
}
