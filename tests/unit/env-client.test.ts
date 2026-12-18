import { describe, expect, it } from "vitest";

import { CLIENT_ENV_KEYS, parseClientEnv } from "@/lib/env/client";
import { EnvValidationError } from "@/lib/env/shared";

const valid = {
  NEXT_PUBLIC_APP_URL: "https://hintly.example",
  NEXT_PUBLIC_SUPABASE_URL: "https://project-ref.supabase.co/",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-key-placeholder",
};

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

describe("client environment", () => {
  it("only declares NEXT_PUBLIC_ variables", () => {
    expect(CLIENT_ENV_KEYS.length).toBeGreaterThan(0);
    for (const key of CLIENT_ENV_KEYS) {
      expect(key.startsWith("NEXT_PUBLIC_")).toBe(true);
    }
  });

  it("accepts valid values and normalises URLs", () => {
    expect(parseClientEnv(valid)).toEqual({
      NEXT_PUBLIC_APP_URL: "https://hintly.example",
      NEXT_PUBLIC_SUPABASE_URL: "https://project-ref.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-key-placeholder",
    });
  });

  it("allows http only for localhost", () => {
    expect(
      parseClientEnv({ ...valid, NEXT_PUBLIC_APP_URL: "http://localhost:3000" })
        .NEXT_PUBLIC_APP_URL,
    ).toBe("http://localhost:3000");

    const error = captureError(() =>
      parseClientEnv({ ...valid, NEXT_PUBLIC_SUPABASE_URL: "http://project-ref.supabase.co" }),
    );
    expect(error.issues).toEqual([
      "NEXT_PUBLIC_SUPABASE_URL: must use https (http is allowed only for localhost)",
    ]);
  });

  it("treats empty values as missing and names every missing variable", () => {
    const error = captureError(() =>
      parseClientEnv({ NEXT_PUBLIC_APP_URL: "", NEXT_PUBLIC_SUPABASE_URL: "   " }),
    );
    expect(error.issues).toEqual([
      "NEXT_PUBLIC_APP_URL: is required",
      "NEXT_PUBLIC_SUPABASE_URL: is required",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: is required",
    ]);
    expect(error.message).toContain("See .env.example");
  });

  it("rejects an application URL with a path", () => {
    const error = captureError(() =>
      parseClientEnv({ ...valid, NEXT_PUBLIC_APP_URL: "https://hintly.example/app" }),
    );
    expect(error.issues).toEqual([
      "NEXT_PUBLIC_APP_URL: must be an origin only, with no path, query or fragment",
    ]);
  });

  it("never includes values in error messages", () => {
    const error = captureError(() =>
      parseClientEnv({ ...valid, NEXT_PUBLIC_SUPABASE_URL: "not a url sentinel-value" }),
    );
    expect(error.message).not.toContain("sentinel-value");
  });
});
