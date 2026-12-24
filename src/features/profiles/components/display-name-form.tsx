"use client";

import { useActionState } from "react";

import { Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { initialFormState } from "@/lib/forms";

import { updateDisplayName } from "../actions";
import { DISPLAY_NAME_MAX_LENGTH } from "../schemas";

export function DisplayNameForm({ current }: { current: string | null }) {
  const [state, action] = useActionState(updateDisplayName, initialFormState);
  return (
    <form action={action} noValidate>
      <Field
        name="displayName"
        label="Display name"
        autoComplete="nickname"
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        defaultValue={state.values?.displayName ?? current ?? ""}
        hint={<span role="status">{state.status === "success" ? "Saved" : null}</span>}
        error={state.fieldErrors?.displayName}
        formError={state.message && state.status === "error" ? state.message : undefined}
        trailing={
          <SubmitButton variant="quiet" pendingLabel="Saving" className="shrink-0">
            Save
          </SubmitButton>
        }
      />
    </form>
  );
}
