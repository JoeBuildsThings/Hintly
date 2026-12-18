"use server";

import { redirect } from "next/navigation";

import { getClientEnv } from "@/lib/env/client";
import { type FormState, fieldErrorsFrom, readText } from "@/lib/forms";
import { safeNextPath } from "@/lib/security/safe-redirect";
import { currentClientKey } from "@/lib/security/request-key";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { type AuthAction, RATE_LIMITED_MESSAGE, isAuthActionAllowed } from "./rate-limit";
import {
  passwordResetRequestSchema,
  passwordUpdateSchema,
  signInSchema,
  signUpSchema,
} from "./schemas";

async function allowed(action: AuthAction): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  return isAuthActionAllowed(action, {
    clientKey: await currentClientKey(),
    rpc: async (args) => admin.rpc("check_auth_rate_limit", args),
  });
}

export async function signUp(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = readText(formData, "email");
  const parsed = signUpSchema.safeParse({ email, password: readText(formData, "password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values: { email } };
  }
  if (!(await allowed("sign_up"))) {
    return { status: "error", message: RATE_LIMITED_MESSAGE, values: { email } };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: `${getClientEnv().NEXT_PUBLIC_APP_URL}/onboarding` },
  });

  if (error) {
    if (error.code === "weak_password") {
      return {
        status: "error",
        fieldErrors: { password: "Choose a stronger password." },
        values: { email },
      };
    }
    console.error("signUp failed", { code: error.code ?? "unknown" });
    return {
      status: "error",
      message: "We could not create your account. Please try again.",
      values: { email },
    };
  }

  // With email confirmation enabled (the default), no session is returned and
  // Supabase does not reveal whether the address was already registered.
  if (data.session) {
    redirect("/onboarding");
  }
  redirect("/check-email");
}

export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = readText(formData, "email");
  const next = safeNextPath(readText(formData, "next"));
  const parsed = signInSchema.safeParse({ email, password: readText(formData, "password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error), values: { email } };
  }
  if (!(await allowed("sign_in"))) {
    return { status: "error", message: RATE_LIMITED_MESSAGE, values: { email } };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.code === "email_not_confirmed"
        ? "Confirm your email address first. Check your inbox for the link we sent."
        : "That email and password do not match an account.";
    if (error.code !== "invalid_credentials" && error.code !== "email_not_confirmed") {
      console.error("signIn failed", { code: error.code ?? "unknown" });
    }
    return { status: "error", message, values: { email } };
  }
  redirect(next);
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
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
  if (!(await allowed("password_reset"))) {
    return { status: "error", message: RATE_LIMITED_MESSAGE, values: { email } };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getClientEnv().NEXT_PUBLIC_APP_URL}/reset-password`,
  });
  if (error) {
    console.error("resetPasswordForEmail failed", { code: error.code ?? "unknown" });
  }
  // Same response whether or not the address has an account.
  return {
    status: "success",
    message: "If an account uses that address, we have sent it a link to reset the password.",
  };
}

export async function updatePassword(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = passwordUpdateSchema.safeParse({
    password: readText(formData, "password"),
    confirmPassword: readText(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) {
    return {
      status: "error",
      message: "Your reset link has expired. Request a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") {
      return {
        status: "error",
        fieldErrors: { password: "Choose a password you have not used here before." },
      };
    }
    if (error.code === "weak_password") {
      return { status: "error", fieldErrors: { password: "Choose a stronger password." } };
    }
    console.error("updateUser failed", { code: error.code ?? "unknown" });
    return { status: "error", message: "We could not update your password. Please try again." };
  }
  redirect("/inbox");
}
