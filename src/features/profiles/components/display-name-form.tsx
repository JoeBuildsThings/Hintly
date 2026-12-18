"use client";

import { useActionState } from "react";

import { Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { Notice } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { updateDisplayName } from "../actions";
import { DISPLAY_NAME_MAX_LENGTH } from "../schemas";

export function DisplayNameForm({ current }: { current: string | null }) {
  const [state, action] = useActionState(updateDisplayName, initialFormState);
  return (
    <form action={action} noValidate className="space-y-4">
      <Field
        name="displayName"
        label="Display name"
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        defaultValue={state.values?.displayName ?? current ?? ""}
        hint="Optional. Shown on your public page. Leave empty to show only your username."
        error={state.fieldErrors?.displayName}
      />
      <div className="flex items-center gap-4">
        <SubmitButton variant="quiet" pendingLabel="Saving...">
          Save name
        </SubmitButton>
        {state.status === "success" ? <Notice tone="success">{state.message}</Notice> : null}
        {state.status === "error" && state.message ? (
          <Notice tone="error">{state.message}</Notice>
        ) : null}
      </div>
    </form>
  );
}
