"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import { LockIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { buttonStyles, cx, largeButton } from "@/components/ui";
import { DEFAULT_PROMPT } from "@/features/profiles/prompt";
import { initialFormState } from "@/lib/forms";

import { sendAnonymousMessage } from "../actions";
import { MESSAGE_MAX_LENGTH, countCharacters } from "../schemas";
import { INK_DELAY_MS, InkSignature, Sheet } from "./note";

/** The count shows only once it matters. */
const COUNT_FROM = 200;

const heading =
  "font-display font-bold text-balance focus:outline-none text-[2.1rem] leading-[1.05] tracking-[-0.035em]";

/** Remounting the inner form resets its action state for a fresh message. */
export function ComposeForm({ username }: { username: string }) {
  const [round, setRound] = useState(0);
  return (
    <ComposeRound
      key={round}
      username={username}
      // After "Send another message", put the keyboard back in the new form.
      focusOnMount={round > 0}
      onAnother={() => setRound((r) => r + 1)}
    />
  );
}

function ComposeRound({
  username,
  focusOnMount,
  onAnother,
}: {
  username: string;
  focusOnMount: boolean;
  onAnother: () => void;
}) {
  const [state, action] = useActionState(sendAnonymousMessage, initialFormState);
  const [text, setText] = useState("");
  // The form resets to the returned values after each submission; keep the
  // copy in step (adjusting state during render, as React recommends). Once
  // sent, the words stay a moment longer, on the note that folds away.
  const [shownState, setShownState] = useState(state);
  // A problem stops being shown as soon as the words change.
  const [edited, setEdited] = useState(false);
  if (shownState !== state) {
    setShownState(state);
    setEdited(false);
    if (state.status !== "success") setText(state.values?.body ?? "");
  }
  const left = MESSAGE_MAX_LENGTH - countCharacters(text);
  const problem = edited ? undefined : (state.fieldErrors?.body ?? state.message);
  const sent = state.status === "success";

  // The submit button disappears on success, which would drop keyboard focus
  // to the top of the page. Move it to the confirmation instead.
  const sentRef = useRef<HTMLHeadingElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!sent) return;
    window.scrollTo({ top: 0 });
    sentRef.current?.focus({ preventScroll: true });
  }, [sent]);
  useEffect(() => {
    if (focusOnMount || state.fieldErrors?.body) textareaRef.current?.focus();
  }, [focusOnMount, state]);

  if (sent) {
    return (
      <div className="relative">
        <h1
          ref={sentRef}
          tabIndex={-1}
          className={cx(heading, "enter text-[clamp(5rem,26vw,7rem)] leading-[0.92]")}
        >
          Sent<span className="sr-only"> to @{username}</span>
        </h1>
        <div className="mt-7 grid gap-3">
          <Link href="/signup" className={cx(buttonStyles.primary, largeButton)}>
            Create your own link
          </Link>
          <button type="button" className={cx(buttonStyles.quiet, largeButton)} onClick={onAnother}>
            Send another message
          </button>
        </div>
        {/* The note just written slips away over the page; nothing waits for it. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-20">
          <Sheet
            seed={username}
            className="max-h-96 origin-top overflow-hidden [animation:fold-away_720ms_var(--ease-out-soft)_both]"
          >
            <p className="compose-text">{text}</p>
          </Sheet>
        </div>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="flex flex-1 flex-col">
      <h1 className={heading}>{DEFAULT_PROMPT}</h1>
      <input type="hidden" name="username" value={username} />
      {/* Honeypot: hidden from people and screen readers, filled by some bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="settle mt-5 flex flex-1 flex-col sm:flex-none">
        <Sheet seed={username} className="flex-1">
          <label htmlFor="body" className="sr-only">
            Your message to @{username}
          </label>
          <div className="grow-text compose-text">
            {/* The copy sets the height, so the note grows as it is written on. */}
            <span aria-hidden="true">{text} </span>
            <textarea
              ref={textareaRef}
              id="body"
              name="body"
              required
              defaultValue={state.values?.body}
              placeholder="Write your message"
              onChange={(event) => {
                setText(event.target.value);
                setEdited(true);
              }}
              aria-invalid={problem || left < 0 ? true : undefined}
              aria-describedby="body-line"
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <InkSignature seed={username} delay={INK_DELAY_MS} />
            {left <= COUNT_FROM ? (
              <span
                className={cx(
                  "font-mono text-[0.875rem] tracking-[-0.03em]",
                  left < 0 ? "font-bold text-[#9a2114]" : "text-note-soft",
                )}
              >
                {left < 0 ? `${(-left).toLocaleString("en")} over` : `${left} left`}
              </span>
            ) : null}
          </div>
        </Sheet>
      </div>

      <div className="dock">
        <SubmitButton pendingLabel="Sending" icon={<LockIcon />} className={largeButton}>
          Send anonymously
        </SubmitButton>
        {/* One line for the promise, or for what went wrong: neither moves the page. */}
        <p
          id="body-line"
          role={problem ? "alert" : undefined}
          className={cx(
            "grid min-h-10 place-items-center text-center text-[0.875rem] leading-5",
            problem ? "font-semibold text-danger" : "text-muted",
          )}
        >
          {problem ?? `@${username} can\u2019t see who you are.`}
        </p>
      </div>
    </form>
  );
}
