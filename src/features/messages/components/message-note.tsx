"use client";

import { useId, useRef, useState } from "react";

import { buttonStyles, cx } from "@/components/ui";

import { PAPERS, type Paper } from "../note/paper";
import { ANSWER_MAX_LENGTH, answerText } from "../story/answer";
import { Note } from "./note";
import { ShareStory } from "./share-story";

const paperNames: Record<Paper, string> = { amber: "Amber", black: "Black", white: "White" };

const INK_DELAY_MS = 120;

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
}: {
  id: string;
  body: string;
  username: string;
  linkHost: string;
}) {
  const [paper, setPaper] = useState<Paper>("amber");
  const [answer, setAnswer] = useState<string | null>(null);
  const [fullScreen, setFullScreen] = useState(false);
  const sheet = useRef<HTMLElement>(null);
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
        { transform: "rotate(-1.4deg) scale(0.985)", offset: 0.35 },
        { transform: "none" },
      ],
      { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }

  return (
    <>
      <article ref={sheet}>
        <h1 className="sr-only">Anonymous message</h1>
        <Note
          {...note}
          inkDelay={INK_DELAY_MS}
          slip={
            answer === null ? null : (
              <div className={cx(slipSize(answer), "grow slap")}>
                {/* The copy sets the height, so the slip grows as it is written on. */}
                <span aria-hidden="true" className="grow-copy">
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
        />
      </article>

      <div className="mt-5 flex items-center justify-between gap-4">
        <fieldset className="-ml-2 flex">
          <legend className="sr-only">Paper</legend>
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
        </fieldset>
        <button
          type="button"
          className={cx(buttonStyles.link, "min-h-11")}
          // Keeps focus on an empty slip: its blur would remove it first, and
          // this tap would then add it back.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setAnswer(answer === null ? "" : null)}
        >
          {answer === null ? "Add your answer" : "Remove answer"}
        </button>
      </div>
      {answer === null ? null : (
        <p id={hintId} className="enter text-right text-[0.92rem] text-muted">
          Never saved, never sent.
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" className={buttonStyles.primary} onClick={() => setFullScreen(true)}>
          Full screen
        </button>
        <ShareStory
          id={id}
          body={body}
          link={`${linkHost}/u/${username}`}
          username={username}
          paper={paper}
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
