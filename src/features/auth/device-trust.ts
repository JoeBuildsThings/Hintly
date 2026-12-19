import { createHmac } from "node:crypto";

import { randomId, signToken, verifyToken } from "@/lib/security/signed-tokens";

/**
 * "Known device" tokens (ADR-021).
 *
 * After a successful sign-in the browser receives a signed, HttpOnly cookie
 * bound to that account. A browser presenting a valid one is judged by its own
 * failed-password count instead of the account's, so an attacker who keeps
 * failing against someone's email cannot throttle the owner's own browsers.
 *
 * It is not a credential and never skips a limit entirely: the password is
 * still required, per-address and per-network limits still apply, and a
 * device with 5 failures in 15 minutes is treated as unknown again.
 */

export const DEVICE_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

type DevicePayload = { p: "device"; exp: number; iat: number; a: string; d: string };

/** Issues a fresh token with a new device id; reissued at every sign-in. */
export function issueDeviceToken(accountKey: string, secret: string, nowSeconds: number): string {
  return signToken<DevicePayload>(
    {
      p: "device",
      iat: nowSeconds,
      exp: nowSeconds + DEVICE_TOKEN_TTL_SECONDS,
      a: accountKey,
      d: randomId(),
    },
    secret,
  );
}

/** The device id if the token is authentic, unexpired and for this account. */
export function deviceIdFor(
  token: string | undefined,
  accountKey: string,
  secret: string,
  nowSeconds: number,
): string | null {
  const payload = verifyToken<DevicePayload>(token, "device", secret, nowSeconds);
  if (
    !payload ||
    payload.a !== accountKey ||
    typeof payload.d !== "string" ||
    !/^[0-9a-f]{32}$/.test(payload.d)
  ) {
    return null;
  }
  return payload.d;
}

/** Opaque key the database uses for a device's failure counter. */
export function deviceRateLimitKey(deviceId: string, secret: string): string {
  return createHmac("sha256", secret).update(`device\u0000${deviceId}`).digest("hex");
}
