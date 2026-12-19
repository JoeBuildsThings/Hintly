import { describe, expect, it } from "vitest";

import { buildSecurityHeaders, parseHstsFlag } from "@/lib/security/headers";

const base = { isDevelopment: false, enableHsts: undefined, supabaseUrl: undefined };

function headerMap(options: Parameters<typeof buildSecurityHeaders>[0]): Map<string, string> {
  return new Map(buildSecurityHeaders(options).map(({ key, value }) => [key, value]));
}

describe("security headers", () => {
  it("sends the baseline headers", () => {
    const headers = headerMap(base);
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Permissions-Policy")).toContain("camera=()");
  });

  it("only reports CSP violations and never enforces CSP yet", () => {
    const headers = headerMap(base);
    expect(headers.has("Content-Security-Policy")).toBe(false);
    const csp = headers.get("Content-Security-Policy-Report-Only") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows unsafe-eval only in development", () => {
    const csp = headerMap({ ...base, isDevelopment: true }).get(
      "Content-Security-Policy-Report-Only",
    );
    expect(csp).toContain("script-src 'self' 'unsafe-eval'");
  });

  it("allows the configured Supabase origin for connections", () => {
    const csp = headerMap({ ...base, supabaseUrl: "https://ref.supabase.co/rest/v1" }).get(
      "Content-Security-Policy-Report-Only",
    );
    expect(csp).toContain("connect-src 'self' https://ref.supabase.co wss://ref.supabase.co");
  });

  it("keeps HSTS off unless explicitly enabled", () => {
    expect(headerMap(base).has("Strict-Transport-Security")).toBe(false);
    expect(headerMap({ ...base, enableHsts: "false" }).has("Strict-Transport-Security")).toBe(
      false,
    );
    expect(headerMap({ ...base, enableHsts: "true" }).get("Strict-Transport-Security")).toBe(
      "max-age=31536000",
    );
  });

  it("rejects ambiguous HSTS flag values", () => {
    expect(() => parseHstsFlag("yes")).toThrow(/HINTLY_ENABLE_HSTS/);
    expect(() => parseHstsFlag("TRUE")).toThrow(/HINTLY_ENABLE_HSTS/);
    expect(parseHstsFlag("")).toBe(false);
  });
});
