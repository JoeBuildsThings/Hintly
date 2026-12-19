import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Joins class names, skipping falsy values. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/*
 * Buttons. Amber (`mark`) is reserved for the one key action on a page;
 * everything else is ink or quiet, so the accent never competes with itself.
 *
 * Feedback: a 1px lift on hover (mouse devices only), a press-in on tap, the
 * amber focus ring on :focus-visible. Tailwind v4 moves elements with the
 * individual translate and scale properties, so those are what transition.
 * With reduced motion the press becomes a brief dim instead of a movement.
 */
const buttonBase =
  "relative inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-[10px] px-5 text-[0.98rem] font-bold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,opacity,translate,scale] duration-(--duration-quick) ease-(--ease-out-soft) motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 motion-safe:active:scale-[0.97] motion-reduce:active:opacity-75 disabled:pointer-events-none disabled:opacity-55";

export const buttonStyles = {
  mark: `${buttonBase} bg-mark text-on-mark hover:bg-[color-mix(in_oklab,var(--color-mark),white_14%)] hover:shadow-[0_6px_20px_-8px_color-mix(in_oklab,var(--color-mark)_70%,transparent)]`,
  primary: `${buttonBase} bg-ink text-paper hover:bg-[color-mix(in_oklab,var(--color-ink),var(--color-mark)_18%)]`,
  quiet: `${buttonBase} border border-line bg-transparent text-ink hover:border-edge hover:bg-raised`,
  danger: `${buttonBase} border border-danger/45 bg-transparent text-danger hover:border-danger hover:bg-danger/10`,
  link: "font-bold text-ink underline decoration-mark/45 decoration-2 underline-offset-[5px] transition-[text-decoration-color,color] duration-(--duration-quick) hover:decoration-mark",
} as const;

/** Secondary link: muted until hovered. */
export const mutedLinkStyles =
  "text-muted underline decoration-transparent underline-offset-4 transition-[color,text-decoration-color] duration-(--duration-quick) hover:text-ink hover:decoration-edge";

/** Smaller button for headers and dense rows; same shape and feedback. */
export const compactButton = "min-h-10 px-4 text-[0.92rem]";

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof buttonStyles }) {
  return <Link className={cx(buttonStyles[variant], className)} {...props} />;
}

export function PageTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={cx(
        "font-display text-[2.3rem] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance sm:text-[3rem]",
        className,
      )}
    >
      {children}
    </h1>
  );
}

/** Second-level heading used for page sections. */
export function SectionHeading({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cx(
        "font-display text-[1.45rem] leading-tight font-bold tracking-[-0.02em] sm:text-[1.6rem]",
        className,
      )}
    >
      {children}
    </h2>
  );
}

/** Inline text link with the house underline. */
export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link className={cx(buttonStyles.link, className)} {...props} />;
}

export function Lede({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx("mt-4 max-w-[58ch] text-[1.08rem] text-muted text-pretty", className)}>
      {children}
    </p>
  );
}

/**
 * A standing condition (for example a paused inbox): a short amber rule on
 * the left, no box. Settles in with the page.
 */
export function Callout({
  tone = "mark",
  children,
  className,
}: {
  tone?: "mark" | "line";
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "settle border-l-[3px] py-1 pl-4",
        tone === "mark" ? "border-mark" : "border-edge",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Status line for a whole form or page. Errors are announced immediately. */
export function Notice({
  tone,
  children,
}: {
  tone: "error" | "success" | "info";
  children: ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "enter border-l-[3px] py-1 pl-3 text-[0.98rem]",
        tone === "error" && "border-danger text-danger",
        tone === "success" && "border-mark text-ink",
        tone === "info" && "border-edge text-muted",
      )}
    >
      {children}
    </p>
  );
}

/** Loading placeholder. Hidden from assistive technology; pair with a status. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx("skeleton block", className)} />;
}

/** Circular progress indicator, sized to the surrounding text. */
export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx("spinner", className)} />;
}

/** A tick, drawn at the current text colour. */
export function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cx("size-4", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
