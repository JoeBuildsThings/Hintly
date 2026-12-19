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

  it("treats empty values as unset", () => {
    expect(
      parseServerEnv({
        SUPABASE_SERVICE_ROLE_KEY: "",
        HINTLY_RATE_LIMIT_SECRET: " ",
        HINTLY_AUTH_FORWARD_CLIENT_IP: "",
      }),
    ).toEqual({
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      HINTLY_RATE_LIMIT_SECRET: undefined,
      HINTLY_AUTH_FORWARD_CLIENT_IP: false,
    });
  });

  it("accepts only true or false for Auth IP forwarding", () => {
    expect(
      parseServerEnv({ HINTLY_AUTH_FORWARD_CLIENT_IP: "true" }).HINTLY_AUTH_FORWARD_CLIENT_IP,
    ).toBe(true);
    expect(
      parseServerEnv({ HINTLY_AUTH_FORWARD_CLIENT_IP: "false" }).HINTLY_AUTH_FORWARD_CLIENT_IP,
    ).toBe(false);
    const error = captureError(() => parseServerEnv({ HINTLY_AUTH_FORWARD_CLIENT_IP: "yes" }));
    expect(error.issues).toEqual(['HINTLY_AUTH_FORWARD_CLIENT_IP: must be "true" or "false"']);
  });

  it("requires a rate-limit secret of at least 32 characters", () => {
    const error = captureError(() => parseServerEnv({ HINTLY_RATE_LIMIT_SECRET: "too-short" }));
    expect(error.issues).toEqual(["HINTLY_RATE_LIMIT_SECRET: must be at least 32 characters"]);
    expect(error.message).not.toContain("too-short");

    expect(
      parseServerEnv({ HINTLY_RATE_LIMIT_SECRET: "x".repeat(32) }).HINTLY_RATE_LIMIT_SECRET,
    ).toHaveLength(32);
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
