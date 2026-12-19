import { createHmac } from "node:crypto";
import { isIPv4, isIPv6 } from "node:net";

/** Minimal header reader so this works with `headers()` and `Headers`. */
export type HeaderReader = { get(name: string): string | null };

/** Opaque HMAC keys for rate limiting. Raw addresses never leave the server. */
export type SenderKeys = { clientKey: string; networkKey: string };

/**
 * Keys for one sender and one recipient. The database stores only a 24-bit
 * prefix of each, and they are keyed with the server secret, so stored
 * counters cannot link a sender's key to the recipients they wrote to.
 */
export type RecipientPairKeys = { pairKey: string; networkPairKey: string };

const MAX_IP_LENGTH = 64;

/**
 * Best-effort client IP from the hosting platform's proxy headers.
 *
 * On Vercel, `x-real-ip` and `x-forwarded-for` are set by the platform. Behind
 * any other host these headers are only trustworthy if a proxy you control
 * overwrites them; otherwise clients can spoof them and rotate rate-limit
 * buckets. Requests without either header share the "unknown" bucket.
 */
export function clientIpFromHeaders(headers: HeaderReader): string {
  const realIp = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = realIp || forwarded;
  if (!candidate || candidate.length > MAX_IP_LENGTH) {
    return "unknown";
  }
  return candidate;
}

/** Expands an IPv6 address to eight lowercase, unpadded hextets. */
function ipv6Hextets(address: string): string[] {
  let text = address.toLowerCase();
  // An embedded IPv4 tail (for example ::ffff:192.0.2.1) becomes two hextets.
  const v4Tail = text.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4Tail?.[1]) {
    const [a, b, c, d] = v4Tail[1].split(".").map(Number) as [number, number, number, number];
    text =
      text.slice(0, -v4Tail[1].length) +
      ((a << 8) | b).toString(16) +
      ":" +
      ((c << 8) | d).toString(16);
  }
  const [head = "", tail] = text.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const fill = tail === undefined ? [] : Array<string>(8 - left.length - right.length).fill("0");
  return [...left, ...fill, ...right].map((part) => parseInt(part, 16).toString(16));
}

/**
 * Groups an address into the units an attacker can cheaply rotate within.
 *
 * - client: an IPv4 address, or an IPv6 /64. A single device or household
 *   normally holds a whole /64 and can change address inside it at will
 *   (IPv6 privacy extensions do so automatically), so a full IPv6 address is
 *   not a meaningful sender unit.
 * - network: an IPv4 /24 or an IPv6 /48, the next unit up.
 *
 * Neither identifies a person: carrier-grade NAT puts many people behind one
 * IPv4 address, and one person can move between networks.
 */
export function senderUnits(ip: string): { client: string; network: string } {
  const unzoned = ip.replace(/^\[|\]$/g, "").split("%")[0] ?? "";

  if (isIPv4(unzoned)) {
    const octets = unzoned.split(".");
    return { client: `v4:${unzoned}`, network: `v4net:${octets.slice(0, 3).join(".")}` };
  }

  if (isIPv6(unzoned)) {
    const hextets = ipv6Hextets(unzoned);
    // IPv4-mapped IPv6 (::ffff:a.b.c.d) is really an IPv4 sender.
    if (hextets.slice(0, 5).every((h) => h === "0") && hextets[5] === "ffff") {
      const value = (parseInt(hextets[6] ?? "0", 16) << 16) | parseInt(hextets[7] ?? "0", 16);
      const v4 = [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join(".");
      return senderUnits(v4);
    }
    return {
      client: `v6:${hextets.slice(0, 4).join(":")}::/64`,
      network: `v6net:${hextets.slice(0, 3).join(":")}::/48`,
    };
  }

  // "unknown" or an unparseable value: one shared bucket per distinct value.
  return { client: `other:${unzoned}`, network: `othernet:${unzoned}` };
}

function hmac(secret: string, purpose: string, value: string): string {
  // The purpose prefix keeps keys for different uses unrelated.
  return createHmac("sha256", secret).update(`${purpose}\u0000${value}`).digest("hex");
}

/** HMAC-SHA256 keys for the request's sender units. */
export function deriveSenderKeys(headers: HeaderReader, secret: string): SenderKeys {
  const units = senderUnits(clientIpFromHeaders(headers));
  return {
    clientKey: hmac(secret, "client", units.client),
    networkKey: hmac(secret, "network", units.network),
  };
}

/** HMAC-SHA256 pair keys for the request's sender units and one recipient. */
export function deriveRecipientPairKeys(
  headers: HeaderReader,
  secret: string,
  username: string,
): RecipientPairKeys {
  const units = senderUnits(clientIpFromHeaders(headers));
  const recipient = username.trim().toLowerCase();
  return {
    pairKey: hmac(secret, "pair", `${units.client}\u0000${recipient}`),
    networkPairKey: hmac(secret, "network-pair", `${units.network}\u0000${recipient}`),
  };
}

/** HMAC-SHA256 key for an email address, used for per-account auth limits. */
export function deriveAccountKey(email: string, secret: string): string {
  return hmac(secret, "account", email.trim().toLowerCase());
}
