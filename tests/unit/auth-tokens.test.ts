import { describe, expect, it } from "vitest";

import {
  DEVICE_TOKEN_TTL_SECONDS,
  deviceIdFor,
  deviceRateLimitKey,
  issueDeviceToken,
} from "@/features/auth/device-trust";
import { maskEmail } from "@/features/auth/email-display";
import {
  derivePurposeKey,
  openToken,
  sealToken,
  signToken,
  verifyToken,
} from "@/lib/security/signed-tokens";

const SECRET = "s".repeat(32);
const OTHER = "o".repeat(32);
const NOW = 1_800_000_000;
const ACCOUNT = "a".repeat(64);

describe("signed tokens", () => {
  const token = signToken({ p: "signup-binding", exp: NOW + 60, a: ACCOUNT }, SECRET);

  it("round-trips a valid token", () => {
    expect(verifyToken(token, "signup-binding", SECRET, NOW)).toMatchObject({ a: ACCOUNT });
  });

  it("rejects expiry, another purpose, another secret and tampering", () => {
    expect(verifyToken(token, "signup-binding", SECRET, NOW + 60)).toBeNull();
    expect(verifyToken(token, "device", SECRET, NOW)).toBeNull();
    expect(verifyToken(token, "signup-binding", OTHER, NOW)).toBeNull();
    const [v, body, tag] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ p: "signup-binding", exp: NOW + 9e9, a: ACCOUNT }),
    ).toString("base64url");
    expect(verifyToken(`${v}.${forged}.${tag}`, "signup-binding", SECRET, NOW)).toBeNull();
    expect(verifyToken(`${v}.${body}.${tag}x`, "signup-binding", SECRET, NOW)).toBeNull();
    expect(verifyToken(`${v}.${body}`, "signup-binding", SECRET, NOW)).toBeNull();
    expect(verifyToken(undefined, "signup-binding", SECRET, NOW)).toBeNull();
    expect(verifyToken("x".repeat(5000), "signup-binding", SECRET, NOW)).toBeNull();
  });

  it("will not accept a token whose payload claims another purpose", () => {
    // Signed with the device key but naming a different purpose inside.
    const confused = signToken({ p: "device", exp: NOW + 60 }, SECRET);
    expect(verifyToken(confused, "signup-binding", SECRET, NOW)).toBeNull();
  });

  it("derives a different key per purpose", () => {
    expect(
      derivePurposeKey(SECRET, "device").equals(derivePurposeKey(SECRET, "signup-binding")),
    ).toBe(false);
  });
});

describe("sealed tokens", () => {
  const payload = { p: "recovery-grant" as const, exp: NOW + 900, at: "access.jwt", rt: "refresh" };
  const sealed = sealToken(payload, SECRET);

  it("hides the payload and round-trips", () => {
    expect(sealed).not.toContain("access");
    expect(Buffer.from(sealed.split(".")[1] ?? "", "base64url").toString()).not.toContain(
      "refresh",
    );
    expect(openToken(sealed, "recovery-grant", SECRET, NOW)).toMatchObject({ at: "access.jwt" });
  });

  it("uses a fresh IV each time", () => {
    expect(sealToken(payload, SECRET)).not.toBe(sealed);
  });

  it("rejects expiry, another secret, another purpose and any modified byte", () => {
    expect(openToken(sealed, "recovery-grant", SECRET, NOW + 900)).toBeNull();
    expect(openToken(sealed, "recovery-grant", OTHER, NOW)).toBeNull();
    expect(openToken(sealed, "device", SECRET, NOW)).toBeNull();
    const raw = Buffer.from(sealed.split(".")[1] ?? "", "base64url");
    raw[20] = (raw[20] ?? 0) ^ 1;
    expect(openToken(`v1.${raw.toString("base64url")}`, "recovery-grant", SECRET, NOW)).toBeNull();
    expect(openToken("v1.abc", "recovery-grant", SECRET, NOW)).toBeNull();
  });
});

describe("known-device tokens", () => {
  it("are bound to one account and expire", () => {
    const token = issueDeviceToken(ACCOUNT, SECRET, NOW);
    const id = deviceIdFor(token, ACCOUNT, SECRET, NOW);
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(deviceIdFor(token, "b".repeat(64), SECRET, NOW)).toBeNull();
    expect(deviceIdFor(token, ACCOUNT, SECRET, NOW + DEVICE_TOKEN_TTL_SECONDS)).toBeNull();
    expect(deviceIdFor(token, ACCOUNT, OTHER, NOW)).toBeNull();
  });

  it("rotate to a new device id on every issue", () => {
    const first = deviceIdFor(issueDeviceToken(ACCOUNT, SECRET, NOW), ACCOUNT, SECRET, NOW);
    const second = deviceIdFor(issueDeviceToken(ACCOUNT, SECRET, NOW), ACCOUNT, SECRET, NOW);
    expect(first).not.toBe(second);
  });

  it("cannot be built from another purpose's token", () => {
    const binding = signToken({ p: "signup-binding", exp: NOW + 60, a: ACCOUNT }, SECRET);
    expect(deviceIdFor(binding, ACCOUNT, SECRET, NOW)).toBeNull();
  });

  it("give the database an opaque per-device key", () => {
    const id = "0".repeat(32);
    expect(deviceRateLimitKey(id, SECRET)).toMatch(/^[0-9a-f]{64}$/);
    expect(deviceRateLimitKey(id, SECRET)).not.toContain(id);
    expect(deviceRateLimitKey(id, OTHER)).not.toBe(deviceRateLimitKey(id, SECRET));
  });
});

describe("maskEmail", () => {
  it("shows the first character and the domain only", () => {
    expect(maskEmail("joseph@example.com")).toBe("j***@example.com");
    expect(maskEmail("a@b.co")).toBe("a***@b.co");
    expect(maskEmail("not-an-email")).toBe("***");
    expect(maskEmail("@example.com")).toBe("***");
  });
});
