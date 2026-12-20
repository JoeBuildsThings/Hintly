"use client";

import Link from "next/link";
import { type ReactNode, useActionState, useEffect, useRef, useState } from "react";

import { SubmitButton } from "@/components/submit-button";
import { Notice, buttonStyles, cx } from "@/components/ui";
import { initialFormState } from "@/lib/forms";

import { sendAnonymousMessage } from "../actions";
import { MESSAGE_MAX_LENGTH, countCharacters } from "../schemas";
import { SendCard } from "./send-card";

/** Ways in for someone staring at an empty box, in the sender's own voice. */
const OPENERS = [
  "Honestly…",
  "First impression:",
  "Unpopular opinion about you:",
  "I never told you…",
] as const;

/** Remounting the inner form resets its action state for a fresh message. */
export function ComposeForm({ username, header }: { username: string; header: ReactNode }) {
  const [round, setRound] = useState(0);
  return (
    <ComposeRound
      key={round}
      username={username}
      header={header}
      // After "Write another message", put the keyboard back in the new form.
      focusOnMount={round > 0}
      onWriteAnother={() => setRound((r) => r + 1)}
    />
  );
}

function ComposeRound({
  username,
  header,
  focusOnMount,
  onWriteAnother,
}: {
  username: string;
  header: ReactNode;
  focusOnMount: boolean;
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
  const sent = state.status === "success";

  // The submit button disappears on success, which would drop keyboard focus
  // to the top of the page. Move it to the confirmation instead.
  const successRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (sent) successRef.current?.focus();
  }, [sent]);
  useEffect(() => {
    if (focusOnMount) textareaRef.current?.focus();
  }, [focusOnMount]);

  function applyOpener(opener: string) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const text = `${opener} `;
    textarea.value = text;
    setLength(countCharacters(text));
    textarea.focus();
    textarea.setSelectionRange(text.length, text.length);
  }

  if (sent) {
    return (
      <SendCard className="max-w-2xl">
        {header}
        <div ref={successRef} tabIndex={-1} className="relative mt-8 focus:outline-none">
          {/* The note just written folds over and slips away (decorative). */}
          <div
            aria-hidden="true"
            className="fold-away pointer-events-none absolute inset-x-0 top-0 h-44 rounded-[12px] border border-edge bg-raised p-5"
          >
            <span className="block h-2.5 w-4/5 rounded-full bg-line" />
            <span className="mt-3 block h-2.5 w-3/5 rounded-full bg-line" />
            <span className="mt-3 block h-2.5 w-2/3 rounded-full bg-line" />
          </div>
          <div className="enter space-y-5 [--i:7]">
            <div className="flex items-start gap-4">
              <SentMark />
              <p
                role="status"
                className="min-w-0 font-display text-[1.6rem] leading-tight font-bold tracking-[-0.02em] text-balance [overflow-wrap:anywhere]"
              >
                Sent. Your message is in @{username}&rsquo;s inbox.
              </p>
            </div>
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
        </div>
      </SendCard>
    );
  }

  return (
    <form action={action} className="max-w-2xl space-y-4">
      <input type="hidden" name="username" value={username} />
      {/* Honeypot: hidden from people and screen readers, filled by some bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {state.message && !bodyError ? <Notice tone="error">{state.message}</Notice> : null}

      <SendCard>
        {header}

        <label htmlFor="body" className="sr-only">
          Your message to @{username}
        </label>
        <textarea
          ref={textareaRef}
          id="body"
          name="body"
          required
          rows={6}
          defaultValue={state.values?.body}
          placeholder={`Write something for @${username}...`}
          onChange={(event) => setLength(countCharacters(event.target.value))}
          aria-invalid={bodyError || over ? true : undefined}
          aria-describedby="body-count body-help"
          className="mt-5 block w-full resize-y bg-transparent text-[1.15rem] leading-relaxed text-ink caret-mark-ink placeholder:text-muted/80 focus:outline-none"
        />

        {length === 0 ? (
          <div role="group" aria-label="Message openers" className="mt-4 flex flex-wrap gap-2">
            {OPENERS.map((opener) => (
              <button
                key={opener}
                type="button"
                onClick={() => applyOpener(opener)}
                className="min-h-11 cursor-pointer rounded-full border border-line px-4 text-[0.92rem] font-bold text-muted hover:border-edge hover:text-ink"
              >
                {opener}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line pt-3">
          <p id="body-help" className="text-[0.92rem] text-muted">
            They won&rsquo;t see who you are.
          </p>
          <span
            id="body-count"
            className={cx(
              "ml-auto font-display text-[0.92rem] tabular-nums transition-colors duration-(--duration-base)",
              over ? "font-bold text-danger" : "text-muted",
            )}
          >
            {over
              ? `${(length - MESSAGE_MAX_LENGTH).toLocaleString("en")} over`
              : `${(MESSAGE_MAX_LENGTH - length).toLocaleString("en")} left`}
            <span className="sr-only"> characters</span>
          </span>
        </div>
      </SendCard>
      {bodyError ? (
        <p role="alert" className="text-[0.95rem] font-bold text-danger">
          {bodyError}
        </p>
      ) : null}
      <SubmitButton variant="mark" pendingLabel="Sending..." className="w-full sm:w-auto">
        Send anonymously
      </SubmitButton>
    </form>
  );
}

/** A tick in an amber disc that pops in once, confirming the send. */
function SentMark() {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 inline-flex size-10 shrink-0 animate-pop items-center justify-center rounded-full bg-mark text-on-mark [animation-delay:480ms]"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          pathLength="1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="draw [--draw-delay:620ms]"
        />
      </svg>
    </span>
  );
}
