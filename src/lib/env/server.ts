import "server-only";

import { z } from "zod";

import {
  type EnvSource,
  EnvValidationError,
  assertNoExposedSecrets,
  optionalString,
  parseEnv,
} from "./shared";

/**
 * Server-only environment variables and secrets.
 *
 * The `server-only` import makes any attempt to bundle this module for the
 * browser fail at build time. No key here may use the `NEXT_PUBLIC_` prefix
 * (checked by tests), because Next.js would publish it.
 *
 * Variables are optional in the schema so that pages which do not need them
 * keep working; code that needs one calls {@link requireServerEnv}.
 */
export const serverEnvSchema = z.object({
  /**
   * Server-only secret key. Used to call the narrowly scoped database functions
   * (see lib/supabase/admin.ts) and, optionally, for Auth IP forwarding.
   */
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  /**
   * Forward the visitor's IP to Supabase Auth (requires an `sb_secret_` key
   * and "IP address forwarding" enabled in the Supabase project).
   */
  HINTLY_AUTH_FORWARD_CLIENT_IP: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.enum(["true", "false"], { error: 'must be "true" or "false"' }).optional(),
    )
    .transform((value) => value === "true"),
  /** HMAC key for rate-limit client keys. */
  HINTLY_RATE_LIMIT_SECRET: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(32, { error: "must be at least 32 characters" }).optional(),
  ),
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

/** Returns a server variable, throwing a clear error if it is not configured. */
export function requireServerEnv<Key extends keyof ServerEnv>(
  key: Key,
): NonNullable<ServerEnv[Key]> {
  const value = getServerEnv()[key];
  if (value === undefined || value === null) {
    throw new EnvValidationError("server", [`${key}: is required for this feature`]);
  }
  return value as NonNullable<ServerEnv[Key]>;
}
