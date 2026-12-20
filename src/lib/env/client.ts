import { z } from "zod";

import {
  type EnvSource,
  parseEnv,
  requiredSecureOrigin,
  requiredSecureUrl,
  requiredString,
} from "./shared";

/**
 * Browser-safe environment variables.
 *
 * Every key must use the `NEXT_PUBLIC_` prefix; the `satisfies` clause below
 * enforces that at compile time. Never add a secret here: these values are
 * inlined into JavaScript sent to every visitor.
 */
const clientEnvShape = {
  NEXT_PUBLIC_APP_URL: requiredSecureOrigin,
  NEXT_PUBLIC_SUPABASE_URL: requiredSecureUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: requiredString,
} satisfies Record<`NEXT_PUBLIC_${string}`, z.ZodType>;

export const clientEnvSchema = z.object(clientEnvShape);

export type ClientEnv = z.output<typeof clientEnvSchema>;

export const CLIENT_ENV_KEYS = Object.keys(clientEnvShape) as ReadonlyArray<keyof ClientEnv>;

/** Validates an explicit source. Pure; used by tests and by {@link getClientEnv}. */
export function parseClientEnv(source: EnvSource): ClientEnv {
  return parseEnv("client", clientEnvSchema, source);
}

/**
 * Next.js only inlines `NEXT_PUBLIC_` variables that are referenced with a
 * literal `process.env.NAME` expression, so each one is listed explicitly
 * rather than reading `process.env` as a whole.
 */
function readClientEnv(): EnvSource {
  return {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

let cachedClientEnv: ClientEnv | undefined;

/**
 * Returns validated public configuration, validating on first use.
 *
 * Validation is lazy so that builds and pages which do not need Supabase yet
 * keep working before infrastructure is configured. Code that does need these
 * values fails with a clear {@link EnvValidationError} instead of running with
 * missing configuration.
 */
export function getClientEnv(): ClientEnv {
  cachedClientEnv ??= parseClientEnv(readClientEnv());
  return cachedClientEnv;
}

/**
 * The app's host (such as "hintlyanonymous.vercel.app") from a configured URL,
 * or null when it is missing or invalid. For display only, on pages that must
 * still build before the environment is configured, such as a preview build.
 */
export function parseAppHost(value: string | undefined): string | null {
  const parsed = requiredSecureOrigin.safeParse(value);
  return parsed.success ? new URL(parsed.data).host : null;
}

/** {@link parseAppHost} for this deployment's NEXT_PUBLIC_APP_URL. */
export function getAppHost(): string | null {
  return parseAppHost(process.env.NEXT_PUBLIC_APP_URL);
}
