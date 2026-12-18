import { describe, expect, it } from "vitest";

import { clientIpFromHeaders, deriveClientKey } from "@/lib/security/client-key";

const SECRET = "s".repeat(32);

describe("client keys", () => {
  it("prefers x-real-ip, then the first x-forwarded-for entry", () => {
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
    expect(clientIpFromHeaders(new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBe(
      "198.51.100.1",
    );
    expect(clientIpFromHeaders(new Headers())).toBe("unknown");
  });

  it("ignores absurdly long header values", () => {
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "1".repeat(100) }))).toBe("unknown");
  });

  it("produces a stable 64-character HMAC that does not contain the IP", () => {
    const headers = new Headers({ "x-real-ip": "203.0.113.7" });
    const key = deriveClientKey(headers, SECRET);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(deriveClientKey(headers, SECRET));
    expect(key).not.toContain("203.0.113.7");
  });

  it("changes with the secret and with the IP", () => {
    const headers = new Headers({ "x-real-ip": "203.0.113.7" });
    expect(deriveClientKey(headers, SECRET)).not.toBe(deriveClientKey(headers, "t".repeat(32)));
    expect(deriveClientKey(headers, SECRET)).not.toBe(
      deriveClientKey(new Headers({ "x-real-ip": "203.0.113.8" }), SECRET),
    );
  });
});
