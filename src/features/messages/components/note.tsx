import type { CSSProperties, ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { cx } from "@/components/ui";

import { INK_BAR, inkPath } from "../note/ink";
import { seedFrom, tornBottom } from "../note/torn";
import { noteType } from "../note/type";

/*
 * The torn paper note: the one object the product is built from. It is
 * written on (/u/[username]), marks what is unread in the inbox, and is read
 * on the message page; the story image draws the same one.
 */

/** The sender is inked out once the page has settled. */
export const INK_DELAY_MS = 120;

/** A sheet of paper with a torn bottom edge, unique to its seed. */
export function Sheet({
  seed,
  className,
  faceClassName,
  children,
}: {
  /** An id: it decides how this sheet is torn. */
  seed: string;
  className?: string;
  faceClassName?: string;
  children?: ReactNode;
}) {
  const number = seedFrom(seed);
  return (
    <div className={cx("sheet", className)}>
      <div className="sheet-core" style={{ clipPath: tornBottom(number + 1) }} />
      <div className={cx("sheet-face", faceClassName)} style={{ clipPath: tornBottom(number) }}>
        {children}
      </div>
    </div>
  );
}

/** The sender's name, inked out where a signature would sit. */
export function InkSignature({
  seed,
  delay,
}: {
  seed: string;
  /** Ink the sender out on arrival, after this many ms. Omit to show it done. */
  delay?: number;
}) {
  return (
    <span className="-ml-0.5 block h-6 shrink-0">
      <span className="sr-only">Signed anonymously</span>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${INK_BAR.width} ${INK_BAR.height}`}
        className="h-full w-auto"
      >
        <path
          d={inkPath(seedFrom(seed))}
          pathLength="1"
          fill="none"
          stroke="currentColor"
          strokeWidth={INK_BAR.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cx(delay !== undefined && "draw")}
          style={{ "--draw-delay": `${delay ?? 0}ms` } as CSSProperties}
        />
      </svg>
    </span>
  );
}

/** A received message as a note. It carries the owner's link, so a screenshot does too. */
export function Note({
  id,
  body,
  username,
  linkHost,
  inkDelay,
}: {
  /** The message id: it decides how this note is torn and inked. */
  id: string;
  body: string;
  username: string;
  linkHost: string;
  inkDelay?: number;
}) {
  const { size, lineHeight } = noteType(body);
  return (
    <Sheet seed={id} faceClassName="pt-6">
      <div className="note-body">
        {/* Rendered as text by React: never as HTML or Markdown. */}
        <p className="note-text" style={{ fontSize: `${size}cqi`, lineHeight }}>
          {body}
        </p>
      </div>
      <div className="mt-7">
        <InkSignature seed={id} delay={inkDelay} />
      </div>
      <p className="mt-6 flex items-center gap-2 font-mono text-[0.8125rem] leading-5 tracking-[-0.03em] text-note-soft">
        <Logo variant="symbol" tone="mono" className="h-4 w-auto" />
        {/* Breaks after "/u/" before it breaks inside the name. */}
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {linkHost}/u/
          <wbr />
          {username}
        </span>
      </p>
    </Sheet>
  );
}
