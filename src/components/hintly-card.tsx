import type { ComponentProps, ReactNode } from "react";

import { cx } from "./ui";

/*
 * The Hintly card: the one object the product is built from. A white strip
 * names whose card it is; the body below carries the colour and the words.
 * The same card is written on (/u/[username]) and read (/inbox/[id]), so a
 * screenshot from either side looks like Hintly. Every surface carries a
 * paper grain (.grain in globals.css); the story image draws a matching one.
 */

export function HintlyCard({
  as: Tag = "div",
  className,
  children,
  ...props
}: {
  as?: "div" | "article";
  className?: string;
  children: ReactNode;
} & Omit<ComponentProps<"div">, "className" | "children">) {
  return (
    <Tag
      className={cx(
        "hintly-card grain flex flex-col overflow-hidden rounded-card border border-line bg-raised text-ink shadow-lip",
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** The monogram disc. Decorative: the name beside it carries the meaning. */
export function Monogram({ letter, className }: { letter: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid size-10 shrink-0 place-items-center rounded-full bg-ink font-display text-[1.1rem] font-bold text-paper",
        className,
      )}
    >
      {letter}
    </span>
  );
}

/** The strip across the top of a card: who it belongs to, and the prompt. */
export function CardStrip({
  lead,
  children,
  aside,
  className,
}: {
  /** Usually a Monogram. */
  lead?: ReactNode;
  children: ReactNode;
  /** Right-aligned detail, such as a time. */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex items-center gap-3 px-5 py-3.5 sm:px-6", className)}>
      {lead}
      <div className="min-w-0 flex-1">{children}</div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </div>
  );
}

const bodyTones = {
  /** Writing: a pale amber the caret and placeholder read clearly on. */
  tint: "card-tint grain bg-[color-mix(in_oklab,var(--color-mark)_24%,var(--color-raised))] text-ink",
  /** A received message: the full brand amber. */
  mark: "grain-amber bg-mark text-on-mark",
  plain: "grain border-t border-line bg-raised text-ink",
} as const;

export function CardBody({
  tone,
  className,
  children,
}: {
  tone: keyof typeof bodyTones;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex-1 px-5 py-5 sm:px-6 sm:py-6", bodyTones[tone], className)}>
      {children}
    </div>
  );
}

/**
 * The graphite panel cards sit on, inset from the screen edge. Inside it the
 * dark tokens apply in either theme (see .stage in globals.css).
 */
export function Stage({
  children,
  className,
  as: Tag = "section",
  labelledBy,
  flush = false,
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div";
  /** No inner padding: the content sets its own (e.g. a full-width strip). */
  flush?: boolean;
  /** Id of the heading that names this section. */
  labelledBy?: string;
}) {
  return (
    <Tag
      aria-labelledby={labelledBy}
      className={cx(
        "stage relative mx-2 rounded-panel sm:mx-4",
        !flush && "px-3 py-8 sm:px-8 sm:py-14",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** A lock, for the line that says a sender stays anonymous. */
export function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cx("size-4 shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
