"use client";

import { useActionState } from "react";

import { Checkbox, Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { Notice, largeButton } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { requestPasswordReset, signIn, signUp, updatePassword } from "../actions";
import { PASSWORD_MIN_LENGTH } from "../schemas";

/*
 * Every field keeps a line for its error, and the last one's also shows a
 * problem with the whole form, so submitting never moves the page.
 */

export function SignUpForm() {
  const [state, action] = useActionState(signUp, initialFormState);
  return (
    <form action={action} noValidate className="mt-7">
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
        hint={`At least ${PASSWORD_MIN_LENGTH} characters`}
        error={state.fieldErrors?.password}
      />
      <Checkbox
        name="adult"
        label={"I\u2019m 18 or older"}
        required
        last
        error={state.fieldErrors?.adult}
        formError={state.message}
      />
      <SubmitButton pendingLabel="Creating account" className={largeButton}>
        Create account
      </SubmitButton>
    </form>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signIn, initialFormState);
  return (
    <form action={action} noValidate className="mt-7">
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
        last
        error={state.fieldErrors?.password}
        formError={state.message}
      />
      <SubmitButton pendingLabel="Signing in" className={largeButton}>
        Sign in
      </SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, initialFormState);
  if (state.status === "success") {
    return <Notice className="mt-7">{state.message}</Notice>;
  }
  return (
    <form action={action} noValidate className="mt-7">
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        last
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
        formError={state.message}
      />
      <SubmitButton pendingLabel="Sending" className={largeButton}>
        Send reset link
      </SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, initialFormState);
  return (
    <form action={action} noValidate className="mt-7">
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters`}
        error={state.fieldErrors?.password}
      />
      <Field
        name="confirmPassword"
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        required
        last
        error={state.fieldErrors?.confirmPassword}
        formError={state.message}
      />
      <SubmitButton pendingLabel="Saving" className={largeButton}>
        Save new password
      </SubmitButton>
    </form>
  );
}
