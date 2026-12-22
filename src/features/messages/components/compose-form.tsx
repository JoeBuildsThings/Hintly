"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import { SubmitButton } from "@/components/submit-button";
import { Notice, buttonStyles, cx } from "@/components/ui";
import { DEFAULT_PROMPT } from "@/features/profiles/prompt";
import { initialFormState } from "@/lib/forms";

import { sendAnonymousMessage } from "../actions";
import { noteType } from "../note/type";
import { MESSAGE_MAX_LENGTH, countCharacters } from "../schemas";
import { NoteNames, Sheet } from "./note";

/** Largest type while writing, in cqi: a first word should not shout. */
const WRITING_MAX = 11;
/** The sender is inked out once the page has settled. */
const INK_DELAY_MS = 120;
/** The count shows only once it matters. */
const COUNT_FROM = 200;

/** Remounting the inner form resets its action state for a fresh message. */
export function ComposeForm({
  username,
  displayName,
}: {
  username: string;
  displayName: string | null;
}) {
  const [round, setRound] = useState(0);
  return (
    <ComposeRound
      key={round}
      username={username}
      displayName={displayName}
      // After "Write another message", put the keyboard back in the new form.
      focusOnMount={round > 0}
      onWriteAnother={() => setRound((r) => r + 1)}
    />
  );
}

function ComposeRound({
  username,
  displayName,
  focusOnMount,
  onWriteAnother,
}: {
  username: string;
  displayName: string | null;
  focusOnMount: boolean;
  onWriteAnother: () => void;
}) {
  const [state, action] = useActionState(sendAnonymousMessage, initialFormState);
  const [text, setText] = useState("");
  // The form resets to the returned values after each submission; keep the
  // copy in step (adjusting state during render, as React recommends). Once
  // sent, the words stay a moment longer, on the note that folds away.
  const [shownState, setShownState] = useState(state);
  if (shownState !== state) {
    setShownState(state);
    if (state.status !== "success") setText(state.values?.body ?? "");
  }
  const length = countCharacters(text);
  const over = length > MESSAGE_MAX_LENGTH;
  const bodyError = state.fieldErrors?.body;
  const sent = state.status === "success";

  // The submit button disappears on success, which would drop keyboard focus
  // to the top of the page. Move it to the confirmation instead.
  const successRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (sent) successRef.current?.focus({ preventScroll: true });
  }, [sent]);
  useEffect(() => {
    if (focusOnMount) textareaRef.current?.focus();
  }, [focusOnMount]);

  // Set as it will arrive, so what is written is what they will read.
  const { size, lineHeight } = noteType(text || DEFAULT_PROMPT);
  const type = { fontSize: `max(${Math.min(size, WRITING_MAX)}cqi, 1rem)`, lineHeight };

  if (sent) {
    return (
      <div>
        <div ref={successRef} tabIndex={-1} className="focus:outline-none">
          <div className="enter space-y-5">
            <div className="flex items-start gap-4">
              <SentMark />
              <p
                role="status"
                className="min-w-0 font-display text-[2.1rem] leading-[1.05] font-bold tracking-[-0.03em] text-balance [overflow-wrap:anywhere]"
              >
                Sent to @{username}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="button" className={buttonStyles.quiet} onClick={onWriteAnother}>
                Write another message
              </button>
              <Link
                href="/signup"
                className={cx(buttonStyles.link, "inline-flex min-h-11 items-center")}
              >
                Get your own link
              </Link>
            </div>
          </div>
        </div>
        {/* The note just written slips away below; nothing waits for it. */}
        <div aria-hidden="true" className="note-leaving mt-8 motion-reduce:hidden">
          <div>
            <Sheet seed={username} className="fold-away">
              <NoteNames seed={username} to={<b>@{username}</b>} />
              <p className="note-text" style={type}>
                {text}
              </p>
            </Sheet>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="username" value={username} />
      {/* Honeypot: hidden from people and screen readers, filled by some bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {state.message && !bodyError ? <Notice tone="error">{state.message}</Notice> : null}

      <Sheet seed={username} className="note-write settle">
        <NoteNames
          seed={username}
          inkDelay={INK_DELAY_MS}
          to={
            <>
              <h1 className="inline font-bold">@{username}</h1>
              {displayName ? <span className="ml-2 opacity-75">{displayName}</span> : null}
            </>
          }
        />
        <label htmlFor="body" className="sr-only">
          Your message to @{username}
        </label>
        <div className="note-text grow" style={type}>
          {/* The copy sets the height, so the note grows as it is written on. */}
          <span aria-hidden="true" className="grow-copy">
            {text || DEFAULT_PROMPT}{" "}
          </span>
          <textarea
            ref={textareaRef}
            id="body"
            name="body"
            required
            rows={3}
            defaultValue={state.values?.body}
            placeholder={DEFAULT_PROMPT}
            onChange={(event) => setText(event.target.value)}
            aria-invalid={bodyError || over ? true : undefined}
            aria-describedby="body-count body-help"
          />
        </div>

        {bodyError ? (
          <p role="alert" className="note-line note-error mb-2">
            {bodyError}
          </p>
        ) : null}

        {MESSAGE_MAX_LENGTH - length <= COUNT_FROM ? (
          <p
            id="body-count"
            className={cx("note-line mt-auto text-right tabular-nums", over && "note-error")}
          >
            {over
              ? `${(length - MESSAGE_MAX_LENGTH).toLocaleString("en")} over`
              : `${MESSAGE_MAX_LENGTH - length} left`}
            <span className="sr-only"> characters</span>
          </p>
        ) : null}
      </Sheet>

      <p id="body-help" className="text-center text-[0.95rem] text-muted">
        They won&rsquo;t see who you are.
      </p>
      <SubmitButton
        variant="primary"
        pendingLabel="Sending..."
        className="min-h-14 w-full text-[1.05rem]"
      >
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
      className="mt-0.5 inline-flex size-10 shrink-0 animate-pop items-center justify-center rounded-full bg-mark text-on-mark "
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          pathLength="1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="draw [--draw-delay:160ms]"
        />
      </svg>
    </span>
  );
}
