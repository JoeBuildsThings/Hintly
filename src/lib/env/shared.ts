import { z } from "zod";

/**
 * Shared building blocks for environment validation.
 *
 * This module must stay free of secrets and of `server-only`, because it is
 * imported by both the client and server environment modules and by
 * next.config.ts.
 */

export type EnvSource = Readonly<Record<string, string | undefined>>;

/** Raised when environment variables are missing or malformed. Never includes values. */
export class EnvValidationError extends Error {
  readonly issues: readonly string[];

  constructor(scope: string, issues: readonly string[]) {
    super(
      `Invalid ${scope} environment configuration:\n${issues
        .map((issue) => `  - ${issue}`)
        .join("\n")}\nSee .env.example for the expected variables.`,
    );
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTNAMES.has(hostname);
}

/** Treats empty strings (for example `KEY=` copied from .env.example) as unset. */
function emptyToUndefined(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

/** A required, non-empty string. */
export const requiredString = z.preprocess(
  emptyToUndefined,
  z.string({ error: "is required" }).trim().min(1, { error: "is required" }),
);

/** An optional string; empty values become `undefined`. */
export const optionalString = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());

function checkSecureUrl(value: string, ctx: z.RefinementCtx, originOnly: boolean): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    ctx.addIssue({ code: "custom", message: "must be an absolute URL" });
    return;
  }

  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalHostname(url.hostname))) {
    ctx.addIssue({
      code: "custom",
      message: "must use https (http is allowed only for localhost)",
    });
  }

  if (url.username || url.password) {
    ctx.addIssue({ code: "custom", message: "must not contain credentials" });
  }

  if (originOnly && value.replace(/\/$/, "") !== url.origin) {
    ctx.addIssue({
      code: "custom",
      message: "must be an origin only, with no path, query or fragment",
    });
  }
}

/** An https URL (http allowed for localhost). Returned without a trailing slash. */
export const secureUrl = z
  .string()
  .trim()
  .superRefine((value, ctx) => checkSecureUrl(value, ctx, false))
  .transform((value) => value.replace(/\/$/, ""));

/** An https origin such as `https://hintly.example` (http allowed for localhost). */
export const secureOrigin = z
  .string()
  .trim()
  .superRefine((value, ctx) => checkSecureUrl(value, ctx, true))
  .transform((value) => new URL(value).origin);

export const requiredSecureUrl = z.preprocess(
  emptyToUndefined,
  z.string({ error: "is required" }).pipe(secureUrl),
);

export const requiredSecureOrigin = z.preprocess(
  emptyToUndefined,
  z.string({ error: "is required" }).pipe(secureOrigin),
);

export const optionalSecureUrl = z.preprocess(emptyToUndefined, secureUrl.optional());

/** Comma-separated list of origins. Unset or empty becomes an empty array. */
export const originList = z.preprocess(
  (value) =>
    typeof value === "string"
      ? value
          .split(",")
          .map((entry) => entry.trim())
          .filter((entry) => entry !== "")
      : [],
  z.array(secureOrigin),
);

/**
 * Parses `source` with `schema`, throwing an {@link EnvValidationError} that
 * lists variable names and problems but never the values themselves.
 */
export function parseEnv<Schema extends z.ZodType>(
  scope: string,
  schema: Schema,
  source: EnvSource,
): z.output<Schema> {
  const result = schema.safeParse(source);
  if (result.success) {
    return result.data;
  }

  const issues = result.error.issues.map((issue) => {
    const name = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return `${name}: ${issue.message}`;
  });
  throw new EnvValidationError(scope, issues);
}

/**
 * Name fragments that indicate a secret. A `NEXT_PUBLIC_` variable whose name
 * contains one of these is almost certainly a misnamed server secret that
 * Next.js would inline into browser bundles.
 */
const SECRET_NAME_PATTERN = /SERVICE_ROLE|SECRET|PRIVATE|PASSWORD|TOKEN/i;

/** Returns the names of public variables that look like secrets. */
export function findExposedSecretNames(source: EnvSource): string[] {
  return Object.keys(source)
    .filter((name) => name.startsWith("NEXT_PUBLIC_") && SECRET_NAME_PATTERN.test(name))
    .sort();
}

/** Throws if any `NEXT_PUBLIC_` variable looks like a server secret. */
export function assertNoExposedSecrets(source: EnvSource): void {
  const exposed = findExposedSecretNames(source);
  if (exposed.length > 0) {
    throw new EnvValidationError(
      "public",
      exposed.map(
        (name) =>
          `${name}: looks like a secret but uses the NEXT_PUBLIC_ prefix, which publishes it to browsers. Rename it without the prefix.`,
      ),
    );
  }
}
