"use client";

import { useActionState, useState } from "react";

import { Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { largeButton } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { createProfile } from "../actions";
import { USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from "../schemas";

export function OnboardingForm({ linkPrefix }: { linkPrefix: string }) {
  const [state, action] = useActionState(createProfile, initialFormState);
  const [name, setName] = useState("");
  return (
    <form action={action} noValidate className="mt-8">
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
        onChange={(event) => setName(event.target.value.trim().toLowerCase())}
        last
        hint={
          <span className="font-mono text-[0.8125rem] tracking-[-0.04em] [overflow-wrap:anywhere]">
            {linkPrefix}
            <wbr />
            {name || "yourname"}
          </span>
        }
        error={state.fieldErrors?.username}
        formError={state.message}
      />
      <SubmitButton pendingLabel="Saving" className={largeButton}>
        Create my link
      </SubmitButton>
    </form>
  );
}
