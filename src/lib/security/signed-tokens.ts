import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

/**
 * Small, dependency-free primitives for cookies the server issues to itself.
 *
 * - signed tokens: readable payload, HMAC-SHA256 tag (integrity only);
 * - sealed tokens: AES-256-GCM, for payloads that must stay confidential.
 *
 * Every token carries its purpose and an expiry inside the authenticated
 * payload, and keys are derived per purpose with HKDF, so a token issued for
 * one purpose can never be accepted for another and nothing is valid forever.
 */

export type TokenPurpose = "device" | "signup-binding" | "recovery-grant";

type Envelope = { p: TokenPurpose; exp: number };

const VERSION = "v1";

/** Derives an independent 256-bit key for one purpose from the server secret. */
export function derivePurposeKey(secret: string, purpose: TokenPurpose): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, "hintly-token-keys", `${VERSION}:${purpose}`, 32));
}

function b64(buffer: Buffer): string {
  return buffer.toString("base64url");
}

function parseEnvelope<T extends Envelope>(
  json: string,
  purpose: TokenPurpose,
  nowSeconds: number,
): T | null {
  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch {
    return null;
  }
  if (
    typeof payload !== "object" ||
    payload === null ||
    (payload as Envelope).p !== purpose ||
    typeof (payload as Envelope).exp !== "number" ||
    (payload as Envelope).exp <= nowSeconds
  ) {
    return null;
  }
  return payload as T;
}

export function signToken<T extends object>(payload: T & Envelope, secret: string): string {
  const body = b64(Buffer.from(JSON.stringify(payload)));
  const tag = createHmac("sha256", derivePurposeKey(secret, payload.p))
    .update(`${VERSION}.${body}`)
    .digest();
  return `${VERSION}.${body}.${b64(tag)}`;
}

/** Returns the payload if the tag, purpose and expiry are all valid. */
export function verifyToken<T extends Envelope>(
  token: string | undefined,
  purpose: TokenPurpose,
  secret: string,
  nowSeconds: number,
): T | null {
  if (!token || token.length > 2048) {
    return null;
  }
  const [version, body, tag] = token.split(".");
  if (version !== VERSION || !body || !tag || token.split(".").length !== 3) {
    return null;
  }
  const expected = createHmac("sha256", derivePurposeKey(secret, purpose))
    .update(`${VERSION}.${body}`)
    .digest();
  const given = Buffer.from(tag, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  return parseEnvelope<T>(Buffer.from(body, "base64url").toString("utf8"), purpose, nowSeconds);
}

export function sealToken<T extends object>(payload: T & Envelope, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derivePurposeKey(secret, payload.p), iv);
  cipher.setAAD(Buffer.from(`${VERSION}:${payload.p}`));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  return `${VERSION}.${b64(Buffer.concat([iv, ciphertext, cipher.getAuthTag()]))}`;
}

/** Decrypts and returns the payload if authentic, of this purpose and unexpired. */
export function openToken<T extends Envelope>(
  token: string | undefined,
  purpose: TokenPurpose,
  secret: string,
  nowSeconds: number,
): T | null {
  if (!token || token.length > 8192) {
    return null;
  }
  const [version, data, ...rest] = token.split(".");
  if (version !== VERSION || !data || rest.length > 0) {
    return null;
  }
  const raw = Buffer.from(data, "base64url");
  if (raw.length < 12 + 16 + 1) {
    return null;
  }
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      derivePurposeKey(secret, purpose),
      raw.subarray(0, 12),
    );
    decipher.setAAD(Buffer.from(`${VERSION}:${purpose}`));
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    const plain = Buffer.concat([
      decipher.update(raw.subarray(12, raw.length - 16)),
      decipher.final(),
    ]).toString("utf8");
    return parseEnvelope<T>(plain, purpose, nowSeconds);
  } catch {
    return null;
  }
}

/** 128 random bits, hex encoded. */
export function randomId(): string {
  return randomBytes(16).toString("hex");
}
