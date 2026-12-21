import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";

import { canSetPasswordWithoutCurrent } from "@/features/auth/recent-verification";
import { getClientEnv } from "@/lib/env/client";
import { getServerEnv } from "@/lib/env/server";
import { clientIpFromHeaders } from "@/lib/security/client-key";
import { SESSION_COOKIE_OPTIONS } from "@/lib/security/cookies";

import { authClientConfig } from "./auth-forwarding";
import type { Database } from "./database.types";
import { cookieMethods } from "./server";

/**
 * The only module that talks to Supabase Auth for unauthenticated flows.
 *
 * It exposes exactly the operations the app needs and never returns a client,
 * so the secret key used for IP forwarding (ADR-020) cannot be reached for
 * database queries or the Auth admin API. Results carry only error codes and
 * the fields callers need.
 */

export type AuthResult = { ok: true } | { ok: false; code: string };
export type SessionTokens = { accessToken: string; refreshToken: string };
export type VerifiedLink = {
  userId: string;
  email: string;
  tokens: SessionTokens;
};

const noPersistence = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

async function forwardingConfig() {
  return authClientConfig({
    enabled: getServerEnv().HINTLY_AUTH_FORWARD_CLIENT_IP === true,
    secretKey: getServerEnv().SUPABASE_SERVICE_ROLE_KEY,
    clientIp: clientIpFromHeaders(await headers()),
  });
}

/** Cookie-backed client for calls that must leave a session in this browser. */
async function cookieAuth() {
  const cookieStore = await cookieMethods();
  const env = getClientEnv();
  const config = await forwardingConfig();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    config.forward ? config.apiKey : env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: cookieStore,
      cookieOptions: SESSION_COOKIE_OPTIONS,
      ...(config.forward ? { global: { headers: config.headers } } : {}),
    },
  ).auth;
}

/** Client that keeps any session in memory only; nothing reaches cookies. */
async function ephemeralAuth(options: { forward: boolean }) {
  const env = getClientEnv();
  const config = options.forward ? await forwardingConfig() : ({ forward: false } as const);
  return createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    config.forward ? config.apiKey : env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: noPersistence, ...(config.forward ? { global: { headers: config.headers } } : {}) },
  ).auth;
}

function failure(error: { code?: string } | null | undefined): AuthResult {
  return { ok: false, code: error?.code ?? "unknown" };
}

export async function signUpWithPassword(
  email: string,
  password: string,
  emailRedirectTo: string,
): Promise<AuthResult & { signedIn?: boolean }> {
  const auth = await cookieAuth();
  const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo } });
  return error ? failure(error) : { ok: true, signedIn: Boolean(data.session) };
}

export async function signInWithPassword(email: string, password: string): Promise<AuthResult> {
  const auth = await cookieAuth();
  const { error } = await auth.signInWithPassword({ email, password });
  return error ? failure(error) : { ok: true };
}

/**
 * Checks a password without touching this browser's session: the sign-in
 * happens on a throwaway client, and the session it creates is revoked.
 */
export async function checkPassword(email: string, password: string): Promise<AuthResult> {
  const auth = await ephemeralAuth({ forward: true });
  const { error } = await auth.signInWithPassword({ email, password });
  if (error) {
    return failure(error);
  }
  await auth.signOut({ scope: "local" });
  return { ok: true };
}

export async function requestPasswordResetEmail(
  email: string,
  redirectTo: string,
): Promise<AuthResult> {
  const auth = await ephemeralAuth({ forward: true });
  const { error } = await auth.resetPasswordForEmail(email, { redirectTo });
  return error ? failure(error) : { ok: true };
}

/**
 * Verifies an email link WITHOUT signing this browser in. The caller decides
 * whether to adopt the session, keep it only as a recovery grant, or revoke it.
 */
export async function verifyEmailLink(
  tokenHash: string,
  type: "email" | "recovery",
): Promise<{ ok: true; link: VerifiedLink } | { ok: false; code: string }> {
  const auth = await ephemeralAuth({ forward: true });
  const { data, error } = await auth.verifyOtp({ token_hash: tokenHash, type });
  const session = data?.session;
  if (error || !session || !data.user?.email) {
    return { ok: false, code: error?.code ?? "no_session" };
  }
  return {
    ok: true,
    link: {
      userId: data.user.id,
      email: data.user.email,
      tokens: { accessToken: session.access_token, refreshToken: session.refresh_token },
    },
  };
}

/** Signs this browser in with a session obtained from verifyEmailLink. */
export async function adoptSession(tokens: SessionTokens): Promise<AuthResult> {
  const auth = await cookieAuth();
  const { error } = await auth.setSession({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
  });
  return error ? failure(error) : { ok: true };
}

/** Revokes a session that will not be used (its refresh token stops working). */
export async function revokeSession(tokens: SessionTokens): Promise<void> {
  const auth = await ephemeralAuth({ forward: false });
  const { error } = await auth.setSession({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
  });
  if (!error) {
    await auth.signOut({ scope: "local" });
  }
}

/**
 * Sets a new password using a recovery session held in a recovery grant,
 * then signs that account out everywhere, so any session an attacker held is
 * revoked and this browser is not left signed in to the account.
 */
export async function setPasswordWithRecoverySession(
  tokens: SessionTokens,
  password: string,
  nowSeconds: number,
): Promise<AuthResult> {
  const auth = await ephemeralAuth({ forward: false });
  const set = await auth.setSession({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
  });
  if (set.error) {
    return failure(set.error);
  }
  const { data: claims } = await auth.getClaims();
  if (!claims?.claims?.sub || !canSetPasswordWithoutCurrent(claims.claims.amr, nowSeconds)) {
    return { ok: false, code: "recovery_expired" };
  }
  const { error } = await auth.updateUser({ password });
  if (error) {
    return failure(error);
  }
  await auth.signOut({ scope: "global" });
  return { ok: true };
}
