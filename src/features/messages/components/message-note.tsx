"use client";

import { ViewTransition, useId, useRef, useState } from "react";

import { buttonStyles, cx } from "@/components/ui";

import { ANSWER_MAX_LENGTH, answerText } from "../story/answer";
import { Note, PAPERS, type Paper } from "./note";
import { ShareStory } from "./share-story";
import { Unseal } from "./unseal";

const paperNames: Record<Paper, string> = { amber: "Amber", black: "Black", cream: "Cream" };

/** The unfold (640ms with its delay) finishes before the ink goes on. */
const INK_AFTER_UNSEAL_MS = 660;
const INK_AFTER_SETTLE_MS = 220;

const slipSize = (answer: string) => (answer.length > 90 ? "slip slip-long" : "slip");

/**
 * The message as a note, with what its owner can do to it before taking a
 * screenshot: write an answer on a slip, change the paper, and fill the
 * screen with the note alone.
 *
 * The answer lives only here. Its field has no name and no form, so it is
 * never submitted, and nothing in this component talks to the server.
 */
export function MessageNote({
  id,
  body,
  username,
  linkHost,
  initial,
  sealed,
}: {
  id: string;
  body: string;
  username: string;
  linkHost: string;
  initial: string;
  /** Unread until now: it unfolds as it opens. */
  sealed: boolean;
}) {
  // Kept from the first render: marking the message read refreshes the page.
  const [arrivedSealed] = useState(sealed);
  const [paper, setPaper] = useState<Paper>("amber");
  const [answer, setAnswer] = useState<string | null>(null);
  const [fullScreen, setFullScreen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const paperGroup = useId();

  const note = { id, body, username, linkHost, paper };
  const written = answerText(answer ?? "");

  function changePaper(next: Paper) {
    setPaper(next);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    sheet.current?.animate(
      [
        { transform: "none" },
        { transform: "rotate(-1.6deg) scale(0.985)", offset: 0.35 },
        { transform: "none" },
      ],
      { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }

  return (
    <>
      <article className={cx("note-frame", !arrivedSealed && "settle")}>
        <h1 className="sr-only">Anonymous message</h1>
        <Unseal sealed={arrivedSealed}>
          <div ref={sheet}>
            <Note
              {...note}
              inkDelay={arrivedSealed ? INK_AFTER_UNSEAL_MS : INK_AFTER_SETTLE_MS}
              slip={
                answer === null ? null : (
                  <div className={cx(slipSize(answer), "slap")}>
                    {/* The copy sets the height, so the slip grows as it is written on. */}
                    <span aria-hidden="true" className="slip-copy">
                      {answer || "Your answer"}{" "}
                    </span>
                    <textarea
                      autoFocus
                      rows={1}
                      maxLength={ANSWER_MAX_LENGTH}
                      value={answer}
                      placeholder="Your answer"
                      aria-label="Your answer"
                      aria-describedby={hintId}
                      onChange={(event) => setAnswer(event.target.value)}
                      onBlur={() => {
                        if (!written) setAnswer(null);
                      }}
                    />
                  </div>
                )
              }
            >
              {(text) => (
                // Paired with the inbox card of the same name (see the inbox list).
                <ViewTransition name={`msg-${id}`} share="message-morph" default="none">
                  {text}
                </ViewTransition>
              )}
            </Note>
          </div>
        </Unseal>
      </article>

      <div className="note-frame mt-8 space-y-7">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={buttonStyles.quiet}
              // Keeps focus on an empty slip: its blur would remove it first,
              // and this tap would then add it back.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setAnswer(answer === null ? "" : null)}
            >
              {answer === null ? "Add your answer" : "Remove answer"}
            </button>
            <button
              type="button"
              className={buttonStyles.quiet}
              onClick={() => setFullScreen(true)}
            >
              Full screen
            </button>
          </div>
          {answer === null ? null : (
            <p id={hintId} className="enter text-[0.92rem] text-muted">
              Your answer is never saved.
            </p>
          )}
        </div>

        <fieldset>
          <legend className="text-[0.98rem] font-bold">Paper</legend>
          <div className="-ml-1.5 flex">
            {PAPERS.map((choice) => (
              <label key={choice} className="swatch" data-paper={choice}>
                <input
                  type="radio"
                  name={paperGroup}
                  className="sr-only"
                  checked={paper === choice}
                  onChange={() => changePaper(choice)}
                />
                <span aria-hidden="true" />
                <span className="sr-only">{paperNames[choice]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <ShareStory
          body={body}
          link={`${linkHost}/u/${username}`}
          username={username}
          initial={initial}
          answer={written ?? ""}
        />
      </div>

      {fullScreen ? (
        <dialog
          ref={(element) => {
            if (element && !element.open) element.showModal();
          }}
          aria-label="Full screen note"
          className="full-note stage"
          onClose={() => setFullScreen(false)}
          onClick={(event) => event.currentTarget.close()}
        >
          <div className="full-note-inner">
            <div className="note-frame full-note-in">
              <Note
                {...note}
                slip={written ? <div className={slipSize(written)}>{written}</div> : null}
              />
            </div>
          </div>
          {/* Fades after a moment so it stays out of the screenshot. */}
          <button type="button" className="full-note-close">
            Close
          </button>
        </dialog>
      ) : null}
    </>
  );
}
