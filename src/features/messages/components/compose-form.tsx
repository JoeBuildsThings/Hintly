"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/submit-button";
import { Notice, buttonStyles } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { sendAnonymousMessage } from "../actions";
import { MESSAGE_MAX_LENGTH, countCharacters } from "../schemas";

/** Remounting the inner form resets its action state for a fresh message. */
export function ComposeForm({ username }: { username: string }) {
  const [round, setRound] = useState(0);
  return (
    <ComposeRound key={round} username={username} onWriteAnother={() => setRound((r) => r + 1)} />
  );
}

function ComposeRound({
  username,
  onWriteAnother,
}: {
  username: string;
  onWriteAnother: () => void;
}) {
  const [state, action] = useActionState(sendAnonymousMessage, initialFormState);
  const [length, setLength] = useState(0);
  // The form resets to the returned values after each submission; keep the
  // counter in step (adjusting state during render, as React recommends).
  const [shownState, setShownState] = useState(state);
  if (shownState !== state) {
    setShownState(state);
    setLength(countCharacters(state.values?.body ?? ""));
  }
  const over = length > MESSAGE_MAX_LENGTH;
  const bodyError = state.fieldErrors?.body;

  if (state.status === "success") {
    return (
      <div className="mt-10 space-y-5">
        <p
          role="status"
          className="font-display text-[1.6rem] leading-tight font-bold tracking-[-0.02em]"
        >
          Sent. Your message is in @{username}&rsquo;s inbox.
        </p>
        <p className="text-muted">They will not see your name or account.</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" className={buttonStyles.quiet} onClick={onWriteAnother}>
            Write another message
          </button>
          <Link href="/signup" className={buttonStyles.link}>
            Get your own link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="mt-10 space-y-4">
      <input type="hidden" name="username" value={username} />
      {/* Honeypot: hidden from people and screen readers, filled by some bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {state.message && !bodyError ? <Notice tone="error">{state.message}</Notice> : null}

      <label htmlFor="body" className="sr-only">
        Your message to @{username}
      </label>
      <textarea
        id="body"
        name="body"
        required
        rows={7}
        defaultValue={state.values?.body}
        placeholder={`Write something for @${username}...`}
        onChange={(event) => setLength(countCharacters(event.target.value))}
        aria-invalid={bodyError || over ? true : undefined}
        aria-describedby="body-count body-help"
        className="block w-full resize-y rounded-[14px] border border-line bg-raised px-4 py-3.5 text-[1.1rem] leading-relaxed text-ink placeholder:text-muted/70 aria-[invalid=true]:border-danger"
      />
      {bodyError ? (
        <p role="alert" className="text-[0.95rem] font-bold text-danger">
          {bodyError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p id="body-help" className="max-w-[44ch] text-[0.92rem] text-muted">
          @{username} will not see your name or account. Plain text only.
        </p>
        <div className="flex items-center gap-4">
          <span
            id="body-count"
            className={over ? "text-[0.92rem] font-bold text-danger" : "text-[0.92rem] text-muted"}
          >
            {length.toLocaleString("en")} / {MESSAGE_MAX_LENGTH.toLocaleString("en")}
            <span className="sr-only"> characters</span>
          </span>
          <SubmitButton variant="mark" pendingLabel="Sending...">
            Send anonymously
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
