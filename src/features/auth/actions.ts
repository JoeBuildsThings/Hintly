"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getClientEnv } from "@/lib/env/client";
import { type FormState, fieldErrorsFrom, readText } from "@/lib/forms";
import { safeNextPath } from "@/lib/security/safe-redirect";
import { accountKeyFor, currentSenderKeys } from "@/lib/security/request-key";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  adoptSession,
  checkPassword,
  requestPasswordResetEmail,
  revokeSession,
  setPasswordWithRecoverySession,
  signInWithPassword,
  signUpWithPassword,
  verifyEmailLink,
} from "@/lib/supabase/auth-gateway";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  bindSignupToBrowser,
  clearRecoveryGrant,
  clearSignupBinding,
  forgetDevice,
  knownDeviceKey,
  readRecoveryGrant,
  rememberDevice,
  signupStartedHere,
  storeRecoveryGrant,
} from "./auth-cookies";
import {
  type AuthAction,
  RATE_LIMITED_MESSAGE,
  isAuthActionAllowed,
  recordFailedSignIn,
  recordSuccessfulSignIn,
} from "./rate-limit";
import {
  deleteAccountSchema,
  passwordResetRequestSchema,
  passwordUpdateSchema,
  signInSchema,
  signUpSchema,
} from "./schemas";
import { getCurrentUser, requireUser } from "./session";

async function allowed(
  action: AuthAction,
  accountKey: string,
  deviceKey: string | null = null,
): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  return isAuthActionAllowed(action, {
    senderKeys: await currentSenderKeys(),
    accountKey,
    deviceKey,
    rpc: async (args) => admin.rpc("check_auth_rate_limit", args),
  });
}

async function clearAccountFailures(accountKey: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  await recordSuccessfulSignIn({
    accountKey,
    rpc: async (args) => admin.rpc("record_successful_sign_in", args),
  });
}

export async function signUp(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = readText(formData, "email");
  const parsed = signUpSchema.safeParse({
    email,
    password: readText(formData, "password"),
    adult: readText(formData, "adult"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values: { email } };
  }
  const accountKey = accountKeyFor(parsed.data.email);
  if (!(await allowed("sign_up", accountKey))) {
    return { status: "error", message: RATE_LIMITED_MESSAGE, values: { email } };
  }

  const result = await signUpWithPassword(
    parsed.data.email,
    parsed.data.password,
    `${getClientEnv().NEXT_PUBLIC_APP_URL}/onboarding`,
  );

  if (!result.ok) {
    if (result.code === "weak_password") {
      return {
        status: "error",
        fieldErrors: { password: "Choose a stronger password." },
        values: { email },
      };
    }
    console.error("signUp failed", { code: result.code });
    return {
      status: "error",
      message: "We could not create your account. Please try again.",
      values: { email },
    };
  }

  // With email confirmation enabled (the default), no session is returned and
  // Supabase does not reveal whether the address was already registered.
  if (result.signedIn) {
    redirect("/onboarding");
  }
  // Only the browser that started sign-up may be signed in by the link
  // (ADR-022). Set even for an existing address, so responses do not differ.
  await bindSignupToBrowser(accountKey);
  redirect("/check-email");
}

export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = readText(formData, "email");
  const next = safeNextPath(readText(formData, "next"));
  const parsed = signInSchema.safeParse({ email, password: readText(formData, "password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values: { email } };
  }
  const accountKey = accountKeyFor(parsed.data.email);
  // A valid known-device cookie swaps the account's failure throttle for this
  // device's own (ADR-021). Address and network limits still apply.
  const deviceKey = await knownDeviceKey(accountKey);
  if (!(await allowed("sign_in", accountKey, deviceKey))) {
    return { status: "error", message: RATE_LIMITED_MESSAGE, values: { email } };
  }

  const result = await signInWithPassword(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    if (result.code === "invalid_credentials") {
      // Counted only once Supabase has actually rejected the password.
      const admin = createSupabaseAdminClient();
      await recordFailedSignIn({
        accountKey,
        deviceKey,
        rpc: async (args) => admin.rpc("record_failed_sign_in", args),
      });
    }
    const message =
      result.code === "email_not_confirmed"
        ? "Confirm your email address first. Check your inbox for the link we sent."
        : "That email and password do not match an account.";
    if (result.code !== "invalid_credentials" && result.code !== "email_not_confirmed") {
      console.error("signIn failed", { code: result.code });
    }
    return { status: "error", message, values: { email } };
  }
  await clearAccountFailures(accountKey);
  await rememberDevice(accountKey);
  redirect(next);
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

const NOT_DELETED_MESSAGE = "Your account wasn't deleted. Try again.";

/**
 * Deletes the signed-in account after re-checking its password. Deleting the
 * Auth user cascades to the profile and every message; the username is then
 * retired by a database trigger. Rate limited like sign-in, so this form cannot
 * be used to guess the password of a session left open.
 */
export async function deleteAccount(_previous: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/settings");
  const parsed = deleteAccountSchema.safeParse({ password: readText(formData, "password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error) };
  }
  if (!user.email) {
    console.error("deleteAccount failed", { code: "no_email" });
    return { status: "error", message: NOT_DELETED_MESSAGE };
  }
  const accountKey = accountKeyFor(user.email);
  const deviceKey = await knownDeviceKey(accountKey);
  if (!(await allowed("sign_in", accountKey, deviceKey))) {
    return { status: "error", message: RATE_LIMITED_MESSAGE };
  }

  const check = await checkPassword(user.email, parsed.data.password);
  if (!check.ok) {
    if (check.code === "invalid_credentials") {
      const admin = createSupabaseAdminClient();
      await recordFailedSignIn({
        accountKey,
        deviceKey,
        rpc: async (args) => admin.rpc("record_failed_sign_in", args),
      });
      return { status: "error", fieldErrors: { password: "That password isn't right." } };
    }
    console.error("deleteAccount failed", { code: check.code });
    return { status: "error", message: NOT_DELETED_MESSAGE };
  }

  const { error } = await createSupabaseAdminClient().auth.admin.deleteUser(user.id);
  if (error) {
    console.error("deleteAccount failed", { code: error.code ?? "unknown" });
    return { status: "error", message: NOT_DELETED_MESSAGE };
  }
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  await forgetDevice();
  redirect("/account-deleted");
}

export async function requestPasswordReset(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = readText(formData, "email");
  const parsed = passwordResetRequestSchema.safeParse({ email });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values: { email } };
  }
  // Independent of sign-in failures: recovery stays available while someone
  // is guessing this account's password (ADR-021).
  if (!(await allowed("password_reset", accountKeyFor(parsed.data.email)))) {
    return { status: "error", message: RATE_LIMITED_MESSAGE, values: { email } };
  }

  const result = await requestPasswordResetEmail(
    parsed.data.email,
    `${getClientEnv().NEXT_PUBLIC_APP_URL}/reset-password`,
  );
  if (!result.ok) {
    console.error("resetPasswordForEmail failed", { code: result.code });
  }
  // Same response whether or not the address has an account.
  return {
    status: "success",
    message: "If an account uses that address, we have sent it a link to reset the password.",
  };
}

const EXPIRED_RESET_MESSAGE = "Your reset link has expired. Request a new one.";

export async function updatePassword(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = passwordUpdateSchema.safeParse({
    password: readText(formData, "password"),
    confirmPassword: readText(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  // Only a recovery grant from a reset link can set a password without the
  // current one; an ordinary signed-in session cannot (ADR-019, ADR-022).
  const grant = await readRecoveryGrant();
  if (!grant) {
    return { status: "error", message: EXPIRED_RESET_MESSAGE };
  }

  const result = await setPasswordWithRecoverySession(
    grant.tokens,
    parsed.data.password,
    Math.floor(Date.now() / 1000),
  );
  if (!result.ok) {
    if (result.code === "same_password") {
      return {
        status: "error",
        fieldErrors: { password: "Choose a password you have not used here before." },
      };
    }
    if (result.code === "weak_password") {
      return { status: "error", fieldErrors: { password: "Choose a stronger password." } };
    }
    await clearRecoveryGrant();
    if (result.code !== "recovery_expired") {
      console.error("updateUser failed", { code: result.code });
    }
    return { status: "error", message: EXPIRED_RESET_MESSAGE };
  }

  // The account was signed out everywhere. If this browser was signed in to
  // the same account, drop its now-revoked cookies too.
  await clearRecoveryGrant();
  const current = await getCurrentUser();
  if (current?.id === grant.userId) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: "local" });
  }
  const accountKey = accountKeyFor(grant.email);
  await clearAccountFailures(accountKey);
  // This browser just proved control of the mailbox, so it may sign in even
  // if someone starts failing passwords against the address again (ADR-021).
  await rememberDevice(accountKey);
  redirect("/login?reset=1");
}

const emailLinkSchema = z.object({
  token_hash: z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9_-]+$/),
  // "signup" is the legacy name Supabase still accepts for "email".
  type: z
    .enum(["email", "signup", "recovery"])
    .transform((type) => (type === "recovery" ? ("recovery" as const) : ("email" as const))),
});

/**
 * Runs when the person presses the button on /auth/confirm (never on GET, so
 * mail scanners that fetch links do not consume them). See ADR-022.
 *
 * - recovery: the browser is not signed in; it receives a short-lived grant
 *   that can only set that account's password, and the page names the account.
 * - email confirmation: the browser is signed in only if it started that
 *   sign-up and holds no other session. Otherwise the address is confirmed
 *   and the person signs in normally. An existing session is never replaced.
 */
export async function confirmEmailLink(formData: FormData): Promise<void> {
  const parsed = emailLinkSchema.safeParse({
    token_hash: readText(formData, "token_hash"),
    type: readText(formData, "type"),
  });
  if (!parsed.success) {
    redirect("/login?error=link");
  }

  const verified = await verifyEmailLink(parsed.data.token_hash, parsed.data.type);
  if (!verified.ok) {
    redirect("/login?error=link");
  }
  const { link } = verified;

  if (parsed.data.type === "recovery") {
    await storeRecoveryGrant(link);
    redirect("/reset-password");
  }

  const current = await getCurrentUser();
  if (current) {
    await revokeSession(link.tokens);
    redirect(current.id === link.userId ? "/onboarding" : "/auth/confirmed?account=other");
  }

  const accountKey = accountKeyFor(link.email);
  if (await signupStartedHere(accountKey)) {
    const adopted = await adoptSession(link.tokens);
    await clearSignupBinding();
    if (adopted.ok) {
      await rememberDevice(accountKey);
      redirect("/onboarding");
    }
  }
  await revokeSession(link.tokens);
  redirect("/login?confirmed=1");
}
