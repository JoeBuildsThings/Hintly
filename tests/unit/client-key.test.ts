import { describe, expect, it } from "vitest";

import {
  clientIpFromHeaders,
  deriveAccountKey,
  deriveRecipientPairKeys,
  deriveSenderKeys,
  senderUnits,
} from "@/lib/security/client-key";

const SECRET = "s".repeat(32);
const keysFor = (ip: string, secret = SECRET) =>
  deriveSenderKeys(new Headers({ "x-real-ip": ip }), secret);

describe("clientIpFromHeaders", () => {
  it("prefers x-real-ip, then the first x-forwarded-for entry", () => {
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
    expect(clientIpFromHeaders(new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBe(
      "198.51.100.1",
    );
    expect(clientIpFromHeaders(new Headers())).toBe("unknown");
  });

  it("ignores absurdly long values", () => {
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "1".repeat(100) }))).toBe("unknown");
  });
});

describe("senderUnits", () => {
  it("uses the IPv4 address as the client and its /24 as the network", () => {
    expect(senderUnits("203.0.113.7")).toEqual({
      client: "v4:203.0.113.7",
      network: "v4net:203.0.113",
    });
  });

  it("groups IPv6 by /64 for the client and /48 for the network", () => {
    expect(senderUnits("2001:db8:1:2:3:4:5:6")).toEqual({
      client: "v6:2001:db8:1:2::/64",
      network: "v6net:2001:db8:1::/48",
    });
  });

  it("normalises IPv6 spelling, case, zones and brackets", () => {
    const expected = senderUnits("2001:db8:0:0::1");
    for (const spelling of [
      "2001:DB8::2",
      "2001:0db8:0000:0000:ffff::9",
      "[2001:db8::3]",
      "2001:db8::4%eth0",
    ]) {
      expect(senderUnits(spelling).client, spelling).toBe(expected.client);
    }
  });

  it("treats IPv4-mapped IPv6 as the IPv4 address", () => {
    expect(senderUnits("::ffff:203.0.113.7")).toEqual(senderUnits("203.0.113.7"));
    expect(senderUnits("::ffff:cb00:7107")).toEqual(senderUnits("203.0.113.7"));
  });

  it("keeps unparseable values in their own bucket", () => {
    expect(senderUnits("unknown")).toEqual({
      client: "other:unknown",
      network: "othernet:unknown",
    });
  });
});

describe("deriveSenderKeys", () => {
  it("returns stable 64-character hex keys that hide the address", () => {
    const keys = keysFor("203.0.113.7");
    expect(keys.clientKey).toMatch(/^[0-9a-f]{64}$/);
    expect(keys.networkKey).toMatch(/^[0-9a-f]{64}$/);
    expect(keys).toEqual(keysFor("203.0.113.7"));
    expect(JSON.stringify(keys)).not.toContain("203.0.113");
  });

  it("gives every address in one IPv6 /64 the same keys (rotation does not help)", () => {
    const a = keysFor("2001:db8:1:2::a");
    for (const ip of [
      "2001:db8:1:2::b",
      "2001:db8:1:2:ffff:ffff:ffff:ffff",
      "2001:db8:1:2:abcd::1",
    ]) {
      expect(keysFor(ip), ip).toEqual(a);
    }
  });

  it("separates /64s inside one /48 as clients but not as a network", () => {
    const a = keysFor("2001:db8:1:2::1");
    const b = keysFor("2001:db8:1:3::1");
    expect(a.clientKey).not.toBe(b.clientKey);
    expect(a.networkKey).toBe(b.networkKey);
  });

  it("shares the network key across an IPv4 /24 only", () => {
    expect(keysFor("203.0.113.7").networkKey).toBe(keysFor("203.0.113.200").networkKey);
    expect(keysFor("203.0.113.7").clientKey).not.toBe(keysFor("203.0.113.200").clientKey);
    expect(keysFor("203.0.113.7").networkKey).not.toBe(keysFor("203.0.114.7").networkKey);
  });

  it("depends on the secret and keeps client, network and account keys unrelated", () => {
    expect(keysFor("203.0.113.7").clientKey).not.toBe(
      keysFor("203.0.113.7", "t".repeat(32)).clientKey,
    );
    const units = keysFor("unknown");
    expect(units.clientKey).not.toBe(units.networkKey);
  });
});

describe("deriveAccountKey", () => {
  it("ignores case and surrounding whitespace in the email address", () => {
    expect(deriveAccountKey("  Someone@Example.COM ", SECRET)).toBe(
      deriveAccountKey("someone@example.com", SECRET),
    );
    expect(deriveAccountKey("someone@example.com", SECRET)).not.toBe(
      deriveAccountKey("other@example.com", SECRET),
    );
  });
});

describe("deriveRecipientPairKeys", () => {
  const pairFor = (ip: string, username: string, secret = SECRET) =>
    deriveRecipientPairKeys(new Headers({ "x-real-ip": ip }), secret, username);

  it("is per recipient, so one sender's keys for two recipients are unrelated", () => {
    const toAlice = pairFor("203.0.113.7", "alice");
    const toBob = pairFor("203.0.113.7", "bob");
    expect(toAlice.pairKey).toMatch(/^[0-9a-f]{64}$/);
    expect(toAlice.pairKey).not.toBe(toBob.pairKey);
    expect(toAlice.networkPairKey).not.toBe(toBob.networkPairKey);
  });

  it("never equals or embeds the sender's own keys", () => {
    const pair = pairFor("203.0.113.7", "alice");
    const sender = keysFor("203.0.113.7");
    for (const value of [sender.clientKey, sender.networkKey]) {
      expect(pair.pairKey).not.toBe(value);
      expect(pair.pairKey).not.toContain(value.slice(0, 6));
    }
  });

  it("normalises the recipient and groups like the sender units", () => {
    expect(pairFor("203.0.113.7", " Alice ")).toEqual(pairFor("203.0.113.7", "alice"));
    expect(pairFor("2001:db8:1:1::1", "alice")).toEqual(pairFor("2001:db8:1:1::ffff", "alice"));
    expect(pairFor("203.0.113.7", "alice").networkPairKey).toBe(
      pairFor("203.0.113.99", "alice").networkPairKey,
    );
    expect(pairFor("203.0.113.7", "alice", "t".repeat(32))).not.toEqual(
      pairFor("203.0.113.7", "alice"),
    );
  });
});
