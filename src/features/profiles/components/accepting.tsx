"use client";

import { useFormStatus } from "react-dom";

import { SubmitButton } from "@/components/submit-button";

import { setAcceptingMessages } from "../actions";

/*
 * Whether new messages can arrive. Both are plain forms, so they work
 * without JavaScript.
 */

function SwitchRow({ accepting }: { accepting: boolean }) {
  const { pending } = useFormStatus();
  // Moves with the tap; the page then confirms it, or puts it back.
  const on = pending ? !accepting : accepting;
  return (
    <button
      type="submit"
      role="switch"
      aria-checked={on}
      disabled={pending}
      className="flex min-h-16 w-full items-center justify-between gap-4 text-left font-bold"
    >
      Take new messages
      <span aria-hidden="true" className="switch-track" />
    </button>
  );
}

export function AcceptingSwitch({ accepting }: { accepting: boolean }) {
  return (
    <form action={setAcceptingMessages}>
      <input type="hidden" name="accepting" value={accepting ? "false" : "true"} />
      <SwitchRow accepting={accepting} />
    </form>
  );
}

/** Shown in a paused inbox, with the way out of it. */
export function ResumeRow() {
  return (
    <form
      action={setAcceptingMessages}
      className="mt-5 flex items-center justify-between gap-4 rounded-cta border border-line bg-raised py-2 pr-2 pl-4"
    >
      <input type="hidden" name="accepting" value="true" />
      <p className="font-bold">Your inbox is paused</p>
      <SubmitButton pendingLabel="Resuming">Resume</SubmitButton>
    </form>
  );
}
