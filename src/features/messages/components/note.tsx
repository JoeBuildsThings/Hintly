import type { CSSProperties, ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { cx } from "@/components/ui";

import { INK_BAR, inkPath } from "../note/ink";
import { seedFrom, tornBottom } from "../note/torn";
import { noteType } from "../note/type";

export const PAPERS = ["amber", "black", "cream"] as const;
export type Paper = (typeof PAPERS)[number];

/**
 * A received message as a torn paper note, made to be screenshotted: the
 * sender inked out, the message as large as it fits, and the owner's link.
 * Every size inside is relative to the note's width (see .note in
 * globals.css), so it is the same picture on any screen.
 */
export function Note({
  id,
  body,
  username,
  linkHost,
  paper,
  inkDelay,
  slip,
  children,
}: {
  /** The message id: it decides how this note is torn and inked. */
  id: string;
  body: string;
  username: string;
  linkHost: string;
  paper: Paper;
  /** Ink the sender out on arrival, after this many ms. Omit to show it done. */
  inkDelay?: number;
  /** The owner's answer, stuck over the bottom corner. */
  slip?: ReactNode;
  /** Wraps the message text, e.g. for a page transition. */
  children?: (text: ReactNode) => ReactNode;
}) {
  const seed = seedFrom(id);
  const { size, lineHeight } = noteType(body);
  // Rendered as text by React: never as HTML or Markdown.
  const text = (
    <p className="note-text" style={{ fontSize: `${size}cqi`, lineHeight }}>
      {body}
    </p>
  );

  return (
    <div className="note" data-paper={paper}>
      <div className="note-sheet">
        <div className="note-shadow" style={{ clipPath: tornBottom(seed + 1) }} />
        <div className="note-core" style={{ clipPath: tornBottom(seed + 1) }} />
        <div className="note-face" style={{ clipPath: tornBottom(seed) }}>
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
                    d={inkPath(seed)}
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
              <dd className="font-bold">@{username}</dd>
            </div>
          </dl>
          {children ? children(text) : text}
          <p className="note-link">
            <Logo variant="symbol" tone="mono" className="note-mark" />
            {/* Breaks after "/u/" before it breaks inside the name. */}
            <span>
              {linkHost}/u/
              <wbr />
              {username}
            </span>
          </p>
        </div>
      </div>
      {slip}
    </div>
  );
}
