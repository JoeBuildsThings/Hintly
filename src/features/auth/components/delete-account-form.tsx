"use client";

import { useActionState, useRef, useState } from "react";

import { Field } from "@/components/form-fields";
import { SubmitButton } from "@/components/submit-button";
import { buttonStyles, cx, largeButton } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { deleteAccount } from "../actions";

/**
 * Two steps, like deleting a message: the first press only opens the password
 * step in its place. A failed attempt keeps the step open. It is the last row
 * on the page, so nothing below it moves.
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
        className="flex min-h-16 w-full items-center text-left font-bold text-danger"
        onClick={() => setOpen(true)}
      >
        Delete account
      </button>
    );
  }

  return (
    <form action={action} noValidate className="enter py-5">
      <p className="mb-5">This deletes your link and every message. It can&rsquo;t be undone.</p>
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        last
        error={state.fieldErrors?.password}
        formError={state.message}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          className={cx(buttonStyles.quiet, largeButton)}
          onClick={() => {
            setOpen(false);
            requestAnimationFrame(() => opener.current?.focus());
          }}
        >
          Keep my account
        </button>
        <SubmitButton variant="danger" pendingLabel="Deleting" className={largeButton}>
          Delete for good
        </SubmitButton>
      </div>
    </form>
  );
}
