import { describe, expect, it } from "vitest";

import { parseServerEnv, serverEnvSchema } from "@/lib/env/server";
import { EnvValidationError, findExposedSecretNames } from "@/lib/env/shared";

function captureError(fn: () => unknown): EnvValidationError {
  try {
    fn();
  } catch (error) {
    if (error instanceof EnvValidationError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected an EnvValidationError");
}

describe("server environment", () => {
  it("never declares a NEXT_PUBLIC_ variable", () => {
    for (const key of Object.keys(serverEnvSchema.shape)) {
      expect(key.startsWith("NEXT_PUBLIC_")).toBe(false);
    }
  });

  it("accepts an environment with no optional infrastructure configured", () => {
    expect(parseServerEnv({ UPSTASH_REDIS_REST_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" })).toEqual({
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
      AUTH_ALLOWED_REDIRECT_ORIGINS: [],
    });
  });

  it("parses redirect origins and rejects paths or insecure hosts", () => {
    expect(
      parseServerEnv({
        AUTH_ALLOWED_REDIRECT_ORIGINS: "https://preview.hintly.example, http://localhost:3000",
      }).AUTH_ALLOWED_REDIRECT_ORIGINS,
    ).toEqual(["https://preview.hintly.example", "http://localhost:3000"]);

    const error = captureError(() =>
      parseServerEnv({
        AUTH_ALLOWED_REDIRECT_ORIGINS:
          "https://ok.example,https://bad.example/path,http://evil.example",
      }),
    );
    expect(error.issues).toEqual([
      "AUTH_ALLOWED_REDIRECT_ORIGINS.1: must be an origin only, with no path, query or fragment",
      "AUTH_ALLOWED_REDIRECT_ORIGINS.2: must use https (http is allowed only for localhost)",
    ]);
  });

  it("requires Upstash URL and token together", () => {
    const error = captureError(() =>
      parseServerEnv({ UPSTASH_REDIS_REST_URL: "https://example.upstash.io" }),
    );
    expect(error.issues).toEqual([
      "UPSTASH_REDIS_REST_TOKEN: must be set together with the other Upstash Redis variable",
    ]);

    expect(
      parseServerEnv({
        UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "token-placeholder",
      }).UPSTASH_REDIS_REST_TOKEN,
    ).toBe("token-placeholder");
  });

  it("refuses secrets that were given a NEXT_PUBLIC_ name", () => {
    const error = captureError(() =>
      parseServerEnv({ NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY: "secret-sentinel" }),
    );
    expect(error.issues[0]).toMatch(/^NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY: looks like a secret/);
    expect(error.message).not.toContain("secret-sentinel");
  });
});

describe("findExposedSecretNames", () => {
  it("flags secret-looking public names and ignores safe ones", () => {
    expect(
      findExposedSecretNames({
        NEXT_PUBLIC_SUPABASE_URL: "x",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "x",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "x",
        NEXT_PUBLIC_UPSTASH_REDIS_REST_TOKEN: "x",
        NEXT_PUBLIC_STRIPE_SECRET_KEY: "x",
        SUPABASE_SERVICE_ROLE_KEY: "x",
      }),
    ).toEqual(["NEXT_PUBLIC_STRIPE_SECRET_KEY", "NEXT_PUBLIC_UPSTASH_REDIS_REST_TOKEN"]);
  });
});
