import { isIP } from "node:net";

export type AuthClientConfig =
  { forward: false } | { forward: true; apiKey: string; headers: { "sb-forwarded-for": string } };

/**
 * Decides whether Supabase Auth requests should carry the visitor's IP.
 *
 * All Auth calls are made from the Next.js server, so without forwarding
 * Supabase Auth applies its per-IP limits (sign-up, sign-in, recovery and
 * verification share 30 requests per 5 minutes by default) to the server's
 * address: every visitor shares one budget. Supabase honours the
 * `Sb-Forwarded-For` header only when "IP address forwarding" is enabled for
 * the project and the request uses a secret key (`sb_secret_...`). Legacy
 * `service_role` JWT keys are not accepted, so they disable forwarding here.
 */
export function authClientConfig(input: {
  enabled: boolean;
  secretKey: string | undefined;
  clientIp: string;
}): AuthClientConfig {
  if (!input.enabled || !input.secretKey?.startsWith("sb_secret_") || isIP(input.clientIp) === 0) {
    return { forward: false };
  }
  return {
    forward: true,
    apiKey: input.secretKey,
    headers: { "sb-forwarded-for": input.clientIp },
  };
}
