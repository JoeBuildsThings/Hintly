"use client";

import { useActionState, useRef, useState } from "react";

import { Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { Notice, buttonStyles } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { deleteAccount } from "../actions";

/**
 * Two steps, like deleting a message: the first press only opens the password
 * step, which rises in under it. A failed attempt keeps the step open.
 */
export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, initialFormState);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  if (!open) {
    return (
      <button
        ref={opener}
        type="button"
        className="-mx-2 min-h-11 rounded-control px-2 text-[0.95rem] font-bold text-danger"
        onClick={() => setOpen(true)}
      >
        Delete account
      </button>
    );
  }

  return (
    <form action={action} noValidate className="enter space-y-4">
      <p>Deletes your account, your link and every message. This can&rsquo;t be undone.</p>
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        error={state.fieldErrors?.password}
      />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton variant="danger" pendingLabel="Deleting...">
          Delete for good
        </SubmitButton>
        <button
          type="button"
          className={buttonStyles.quiet}
          onClick={() => {
            setOpen(false);
            requestAnimationFrame(() => opener.current?.focus());
          }}
        >
          Keep my account
        </button>
      </div>
    </form>
  );
}
