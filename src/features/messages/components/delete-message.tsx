"use client";

import { useState } from "react";

import { SubmitButton } from "@/components/submit-button";
import { buttonStyles } from "@/components/ui";

import { deleteMessage } from "../actions";

/** Two-step delete so a single misplaced tap cannot remove a message. */
export function DeleteMessage({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        className="-mx-2 min-h-11 rounded-control px-2 text-[0.95rem] text-muted transition-colors duration-(--duration-quick) hover:text-danger"
        onClick={() => setConfirming(true)}
      >
        Delete message
      </button>
    );
  }

  return (
    <form action={deleteMessage} className="enter flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <p className="w-full text-[0.95rem] sm:w-auto">Delete this message permanently?</p>
      <SubmitButton variant="danger" pendingLabel="Deleting...">
        Yes, delete it
      </SubmitButton>
      <button type="button" className={buttonStyles.quiet} onClick={() => setConfirming(false)}>
        Keep it
      </button>
    </form>
  );
}
