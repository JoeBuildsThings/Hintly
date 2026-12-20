"use client";

import { useActionState } from "react";

import { Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { Notice } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { createProfile } from "../actions";
import { DISPLAY_NAME_MAX_LENGTH, USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from "../schemas";

export function OnboardingForm({ linkPrefix }: { linkPrefix: string }) {
  const [state, action] = useActionState(createProfile, initialFormState);
  return (
    <form action={action} noValidate className="mt-8 space-y-6">
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <Field
        name="username"
        label="Username"
        required
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        minLength={USERNAME_MIN_LENGTH}
        maxLength={USERNAME_MAX_LENGTH}
        pattern="[A-Za-z0-9_]+"
        defaultValue={state.values?.username}
        hint={
          <>
            <span className="font-bold text-ink">{linkPrefix}yourname</span>
            <span className="block">
              {USERNAME_MIN_LENGTH} to {USERNAME_MAX_LENGTH} letters, numbers or underscores
            </span>
          </>
        }
        error={state.fieldErrors?.username}
      />
      <Field
        name="displayName"
        label="Display name (optional)"
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        autoComplete="nickname"
        defaultValue={state.values?.displayName}
        hint="Shown above your message box"
        error={state.fieldErrors?.displayName}
      />
      <SubmitButton pendingLabel="Saving..." className="w-full sm:w-auto">
        Create my link
      </SubmitButton>
    </form>
  );
}
