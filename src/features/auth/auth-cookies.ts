import "server-only";

import { cookies } from "next/headers";

import { requireServerEnv } from "@/lib/env/server";
import { COOKIE_NAMES, securityCookieOptions } from "@/lib/security/cookies";
import { openToken, sealToken, signToken, verifyToken } from "@/lib/security/signed-tokens";
import type { SessionTokens } from "@/lib/supabase/auth-gateway";

import {
  DEVICE_TOKEN_TTL_SECONDS,
  deviceIdFor,
  deviceRateLimitKey,
  issueDeviceToken,
} from "./device-trust";

/**
 * The three security cookies Hintly issues to itself (ADR-021, ADR-022).
 * All are HttpOnly, purpose-bound and expiring; see signed-tokens.ts.
 *
 * Token keys are derived with HKDF from HINTLY_RATE_LIMIT_SECRET under a
 * distinct label, so they are independent of the rate-limit HMAC keys.
 */

export const SIGNUP_BINDING_TTL_SECONDS = 24 * 60 * 60;
export const RECOVERY_GRANT_TTL_SECONDS = 15 * 60;

function secret(): string {
  return requireServerEnv("HINTLY_RATE_LIMIT_SECRET");
}

function now(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * Expires a cookie with the same attributes it was set with: a browser drops
 * a `__Host-` deletion that is not Secure with Path=/.
 */
async function expire(name: string, sameSite: "lax" | "strict" = "lax"): Promise<void> {
  (await cookies()).set(name, "", securityCookieOptions(0, sameSite));
}

// Known device ---------------------------------------------------------------

/** The device rate-limit key if this browser holds a valid token for the account. */
export async function knownDeviceKey(accountKey: string): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAMES.device)?.value;
  const deviceId = deviceIdFor(token, accountKey, secret(), now());
  return deviceId ? deviceRateLimitKey(deviceId, secret()) : null;
}

/** Issues a new device token (new id) after a successful sign-in: rotation. */
export async function rememberDevice(accountKey: string): Promise<void> {
  (await cookies()).set(
    COOKIE_NAMES.device,
    issueDeviceToken(accountKey, secret(), now()),
    securityCookieOptions(DEVICE_TOKEN_TTL_SECONDS),
  );
}

/** Drops the device token, for an account that no longer exists. */
export async function forgetDevice(): Promise<void> {
  await expire(COOKIE_NAMES.device);
}

// Sign-up binding ------------------------------------------------------------

type SignupBinding = { p: "signup-binding"; exp: number; a: string };

/** Marks this browser as the one that started sign-up for the account. */
export async function bindSignupToBrowser(accountKey: string): Promise<void> {
  (await cookies()).set(
    COOKIE_NAMES.signupBinding,
    signToken<SignupBinding>(
      { p: "signup-binding", exp: now() + SIGNUP_BINDING_TTL_SECONDS, a: accountKey },
      secret(),
    ),
    securityCookieOptions(SIGNUP_BINDING_TTL_SECONDS),
  );
}

/** True if this browser started sign-up for exactly this account. */
export async function signupStartedHere(accountKey: string): Promise<boolean> {
  const token = (await cookies()).get(COOKIE_NAMES.signupBinding)?.value;
  const payload = verifyToken<SignupBinding>(token, "signup-binding", secret(), now());
  return payload?.a === accountKey;
}

export async function clearSignupBinding(): Promise<void> {
  await expire(COOKIE_NAMES.signupBinding);
}

// Recovery grant -------------------------------------------------------------

export type RecoveryGrant = { userId: string; email: string; tokens: SessionTokens };
type SealedGrant = {
  p: "recovery-grant";
  exp: number;
  u: string;
  e: string;
  at: string;
  rt: string;
};

/**
 * Stores a verified recovery session, encrypted, for the reset form. The
 * browser is NOT signed in: the grant can only set this account's password.
 * SameSite=Strict keeps it out of cross-site requests.
 */
export async function storeRecoveryGrant(grant: RecoveryGrant): Promise<void> {
  (await cookies()).set(
    COOKIE_NAMES.recoveryGrant,
    sealToken<SealedGrant>(
      {
        p: "recovery-grant",
        exp: now() + RECOVERY_GRANT_TTL_SECONDS,
        u: grant.userId,
        e: grant.email,
        at: grant.tokens.accessToken,
        rt: grant.tokens.refreshToken,
      },
      secret(),
    ),
    securityCookieOptions(RECOVERY_GRANT_TTL_SECONDS, "strict"),
  );
}

export async function readRecoveryGrant(): Promise<RecoveryGrant | null> {
  const token = (await cookies()).get(COOKIE_NAMES.recoveryGrant)?.value;
  const payload = openToken<SealedGrant>(token, "recovery-grant", secret(), now());
  if (
    !payload ||
    typeof payload.u !== "string" ||
    typeof payload.e !== "string" ||
    typeof payload.at !== "string" ||
    typeof payload.rt !== "string"
  ) {
    return null;
  }
  return {
    userId: payload.u,
    email: payload.e,
    tokens: { accessToken: payload.at, refreshToken: payload.rt },
  };
}

export async function clearRecoveryGrant(): Promise<void> {
  await expire(COOKIE_NAMES.recoveryGrant, "strict");
}
