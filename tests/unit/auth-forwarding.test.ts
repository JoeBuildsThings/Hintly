import { describe, expect, it } from "vitest";

import { authClientConfig } from "@/lib/supabase/auth-forwarding";

const secretKey = "sb_secret_example_not_real";

describe("authClientConfig", () => {
  it("forwards the visitor IP only when enabled with an sb_secret_ key", () => {
    expect(authClientConfig({ enabled: true, secretKey, clientIp: "203.0.113.7" })).toEqual({
      forward: true,
      apiKey: secretKey,
      headers: { "sb-forwarded-for": "203.0.113.7" },
    });
    expect(authClientConfig({ enabled: true, secretKey, clientIp: "2001:db8::1" })).toMatchObject({
      forward: true,
    });
  });

  it("does not forward when disabled, without a secret key, or with a legacy JWT key", () => {
    expect(authClientConfig({ enabled: false, secretKey, clientIp: "203.0.113.7" })).toEqual({
      forward: false,
    });
    expect(
      authClientConfig({ enabled: true, secretKey: undefined, clientIp: "203.0.113.7" }),
    ).toEqual({
      forward: false,
    });
    expect(
      authClientConfig({
        enabled: true,
        secretKey: "eyJhbGciOiJIUzI1NiJ9.x.y",
        clientIp: "203.0.113.7",
      }),
    ).toEqual({ forward: false });
  });

  it("never forwards a value that is not an IP address", () => {
    for (const clientIp of ["unknown", "203.0.113.7, 10.0.0.1", "<script>", ""]) {
      expect(authClientConfig({ enabled: true, secretKey, clientIp })).toEqual({ forward: false });
    }
  });
});
