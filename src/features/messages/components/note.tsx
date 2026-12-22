import type { CSSProperties, ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { cx } from "@/components/ui";

import { INK_BAR, inkPath } from "../note/ink";
import type { Paper } from "../note/paper";
import { seedFrom, tornBottom } from "../note/torn";
import { noteType } from "../note/type";

/*
 * The torn paper note: the one object the product is built from. It is
 * written on (/u/[username]), listed in the inbox, and read and screenshotted
 * on the message page; the story image draws the same one.
 * Sizes inside are relative to the note's width (see .note in globals.css),
 * so it is the same picture on any screen.
 */

/** A sheet of paper with a torn bottom edge, unique to its seed. */
export function Sheet({
  seed,
  paper = "amber",
  className,
  faceClassName,
  children,
  slip,
}: {
  /** An id: it decides how this sheet is torn. */
  seed: string;
  paper?: Paper;
  className?: string;
  faceClassName?: string;
  children?: ReactNode;
  /** Something stuck over the bottom corner. */
  slip?: ReactNode;
}) {
  const number = seedFrom(seed);
  const under = { clipPath: tornBottom(number + 1) };
  return (
    <div className={cx("note", className)} data-paper={paper}>
      <div className="note-sheet">
        <div className="note-shadow" style={under} />
        <div className="note-core" style={under} />
        <div className={cx("note-face", faceClassName)} style={{ clipPath: tornBottom(number) }}>
          {children}
        </div>
      </div>
      {slip}
    </div>
  );
}

/** "From" with the sender inked out, and "To" with the owner. */
export function NoteNames({
  seed,
  to,
  inkDelay,
}: {
  seed: string;
  to: ReactNode;
  /** Ink the sender out on arrival, after this many ms. Omit to show it done. */
  inkDelay?: number;
}) {
  return (
    <dl className="note-names">
      <div>
        <dt>From</dt>
        <dd>
          <span className="sr-only">Anonymous</span>
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${INK_BAR.width} ${INK_BAR.height}`}
            className="note-ink"
          >
            <path
              d={inkPath(seedFrom(seed))}
              pathLength="1"
              fill="none"
              stroke="currentColor"
              strokeWidth={INK_BAR.stroke}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={cx(inkDelay !== undefined && "ink-in")}
              style={{ "--draw-delay": `${inkDelay ?? 0}ms` } as CSSProperties}
            />
          </svg>
        </dd>
      </div>
      <div>
        <dt>To</dt>
        <dd>{to}</dd>
      </div>
    </dl>
  );
}

/** A received message as a note, made to be screenshotted. */
export function Note({
  id,
  body,
  username,
  linkHost,
  paper,
  inkDelay,
  slip,
}: {
  /** The message id: it decides how this note is torn and inked. */
  id: string;
  body: string;
  username: string;
  linkHost: string;
  paper: Paper;
  inkDelay?: number;
  /** The owner's answer. */
  slip?: ReactNode;
}) {
  const { size, lineHeight } = noteType(body);
  return (
    <Sheet seed={id} paper={paper} slip={slip}>
      <NoteNames seed={id} inkDelay={inkDelay} to={<b>@{username}</b>} />
      {/* Rendered as text by React: never as HTML or Markdown. */}
      <p className="note-text" style={{ fontSize: `${size}cqi`, lineHeight }}>
        {body}
      </p>
      <p className="note-link">
        <Logo variant="symbol" tone="mono" className="note-mark" />
        {/* Breaks after "/u/" before it breaks inside the name. */}
        <span>
          {linkHost}/u/
          <wbr />
          {username}
        </span>
      </p>
    </Sheet>
  );
}
