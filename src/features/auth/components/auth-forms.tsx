"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { Notice } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { requestPasswordReset, signIn, signUp, updatePassword } from "../actions";
import { PASSWORD_MIN_LENGTH } from "../schemas";

export function SignUpForm() {
  const [state, action] = useActionState(signUp, initialFormState);
  return (
    <form action={action} noValidate className="mt-8 space-y-5">
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters. A short phrase works well.`}
        error={state.fieldErrors?.password}
      />
      <SubmitButton pendingLabel="Creating account..." className="w-full sm:w-auto">
        Create account
      </SubmitButton>
    </form>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signIn, initialFormState);
  return (
    <form action={action} noValidate className="mt-8 space-y-5">
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <SubmitButton pendingLabel="Signing in...">Sign in</SubmitButton>
        <Link
          href="/forgot-password"
          className="text-[0.95rem] text-muted hover:text-ink hover:underline"
        >
          Forgot your password?
        </Link>
      </div>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, initialFormState);
  if (state.status === "success") {
    return (
      <div className="mt-8">
        <Notice tone="success">{state.message}</Notice>
      </div>
    );
  }
  return (
    <form action={action} noValidate className="mt-8 space-y-5">
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <SubmitButton pendingLabel="Sending...">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, initialFormState);
  return (
    <form action={action} noValidate className="mt-8 space-y-5">
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        error={state.fieldErrors?.password}
      />
      <Field
        name="confirmPassword"
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirmPassword}
      />
      <SubmitButton pendingLabel="Saving...">Save new password</SubmitButton>
    </form>
  );
}
