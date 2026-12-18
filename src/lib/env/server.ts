import "server-only";

import { z } from "zod";

import {
  type EnvSource,
  assertNoExposedSecrets,
  optionalSecureUrl,
  optionalString,
  originList,
  parseEnv,
} from "./shared";

/**
 * Server-only environment variables and secrets.
 *
 * The `server-only` import makes any attempt to bundle this module for the
 * browser fail at build time. No key here may use the `NEXT_PUBLIC_` prefix
 * (checked by tests), because Next.js would publish it.
 *
 * Variables are optional until the feature that needs them lands; feature
 * code must then require them explicitly rather than assuming they exist.
 */
export const serverEnvSchema = z
  .object({
    /** Bypasses RLS. Only for narrowly scoped, reviewed server operations. */
    SUPABASE_SERVICE_ROLE_KEY: optionalString,
    UPSTASH_REDIS_REST_URL: optionalSecureUrl,
    UPSTASH_REDIS_REST_TOKEN: optionalString,
    AUTH_ALLOWED_REDIRECT_ORIGINS: originList,
  })
  .superRefine((env, ctx) => {
    const hasUrl = env.UPSTASH_REDIS_REST_URL !== undefined;
    const hasToken = env.UPSTASH_REDIS_REST_TOKEN !== undefined;
    if (hasUrl !== hasToken) {
      ctx.addIssue({
        code: "custom",
        path: [hasUrl ? "UPSTASH_REDIS_REST_TOKEN" : "UPSTASH_REDIS_REST_URL"],
        message: "must be set together with the other Upstash Redis variable",
      });
    }
  });

export type ServerEnv = z.output<typeof serverEnvSchema>;

/** Validates an explicit source. Pure; used by tests and by {@link getServerEnv}. */
export function parseServerEnv(source: EnvSource): ServerEnv {
  assertNoExposedSecrets(source);
  return parseEnv("server", serverEnvSchema, source);
}

let cachedServerEnv: ServerEnv | undefined;

/**
 * Returns validated server configuration, validating on first use so that the
 * build does not require infrastructure secrets. Never log or return the
 * result to clients.
 */
export function getServerEnv(): ServerEnv {
  cachedServerEnv ??= parseServerEnv(process.env);
  return cachedServerEnv;
}
