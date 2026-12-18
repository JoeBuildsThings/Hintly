import { createHmac } from "node:crypto";

/** Minimal header reader so this works with `headers()` and `Headers`. */
export type HeaderReader = { get(name: string): string | null };

const MAX_IP_LENGTH = 64;

/**
 * Best-effort client IP from the hosting platform's proxy headers.
 *
 * On Vercel, `x-real-ip` and `x-forwarded-for` are set by the platform. Behind
 * any other host these headers are only trustworthy if a proxy you control
 * overwrites them; otherwise clients can spoof them and rotate rate-limit
 * buckets (the per-recipient limit still applies).
 */
export function clientIpFromHeaders(headers: HeaderReader): string {
  const realIp = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = realIp || forwarded;
  if (!candidate || candidate.length > MAX_IP_LENGTH) {
    return "unknown";
  }
  return candidate;
}

/**
 * Derives an opaque rate-limit key: HMAC-SHA256 of the client IP. The raw IP
 * is never sent to the database or stored.
 */
export function deriveClientKey(headers: HeaderReader, secret: string): string {
  return createHmac("sha256", secret).update(clientIpFromHeaders(headers)).digest("hex");
}
