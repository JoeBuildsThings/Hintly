import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Joins class names, skipping falsy values. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/*
 * Buttons. Amber (`primary`) is reserved for the one key action on a page;
 * everything else is quiet, so the accent never competes with itself. The
 * press feedback is `.press` in globals.css.
 */
const buttonBase =
  "press relative inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-control px-4 text-[0.95rem] font-bold whitespace-nowrap disabled:pointer-events-none";

export const buttonStyles = {
  primary: `${buttonBase} bg-mark text-on-mark shadow-[inset_0_-3px_0_rgb(90_55_0/0.26)] hover:bg-[color-mix(in_oklab,var(--color-mark),white_16%)]`,
  quiet: `${buttonBase} border border-line bg-raised text-ink hover:border-edge`,
  danger: `${buttonBase} bg-danger text-paper hover:bg-[color-mix(in_oklab,var(--color-danger),var(--color-ink)_14%)]`,
  link: "font-bold text-ink underline decoration-edge decoration-2 underline-offset-[5px] transition-[text-decoration-color] duration-(--duration-quick) hover:decoration-ink",
} as const;

/** The full-width size, for a page's main action and anything beside it. */
export const largeButton = "min-h-14 w-full rounded-cta px-5 text-[1.06rem]";

/** A 44px square for an icon on its own. Always give it an aria-label. */
export const iconButton =
  "press grid size-11 shrink-0 place-items-center rounded-control text-ink hover:bg-raised";

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof buttonStyles }) {
  return <Link className={cx(buttonStyles[variant], className)} {...props} />;
}

/** A secondary way on, centred under a page's main action with a 44px target. */
export function NextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cx(
        "mx-auto flex min-h-11 w-fit items-center px-2 text-[0.95rem] font-semibold text-muted transition-colors duration-(--duration-quick) hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function PageTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={cx(
        "font-display text-[clamp(1.9rem,9.4vw,2.3rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance",
        className,
      )}
    >
      {children}
    </h1>
  );
}

export function Lede({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("mt-3 text-[1.05rem] text-muted text-balance", className)}>{children}</p>;
}

/** Something that is true for the whole page: a plain box, no coloured edge. */
export function Notice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      role="status"
      className={cx("rounded-control border border-line bg-raised px-4 py-3", className)}
    >
      {children}
    </p>
  );
}

/** Confirms something just done. It floats, so the page under it never moves. */
export function Toast({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="toast">
      {children}
    </p>
  );
}

/** Shows one of several labels in a cell sized for the longest (see .swap). */
export function Swap<Key extends string>({
  show,
  labels,
}: {
  show: Key;
  labels: Record<Key, ReactNode>;
}) {
  return (
    <span className="swap">
      {(Object.keys(labels) as Key[]).map((key) => (
        <span key={key} data-on={key === show || undefined}>
          {labels[key]}
        </span>
      ))}
    </span>
  );
}
