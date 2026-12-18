import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Joins class names, skipping falsy values. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-5 text-[0.98rem] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const buttonStyles = {
  primary: `${buttonBase} bg-ink text-paper hover:bg-ink/85`,
  mark: `${buttonBase} bg-mark text-on-mark hover:bg-mark/85`,
  quiet: `${buttonBase} border border-line bg-transparent text-ink hover:bg-line/40`,
  danger: `${buttonBase} border border-danger/40 bg-transparent text-danger hover:bg-danger/10`,
  link: "font-bold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink",
} as const;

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
        "font-display text-[2.1rem] leading-[1.05] font-bold tracking-[-0.025em] text-balance sm:text-[2.6rem]",
        className,
      )}
    >
      {children}
    </h1>
  );
}

export function Lede({ children }: { children: ReactNode }) {
  return <p className="mt-3 max-w-[60ch] text-[1.06rem] text-muted text-pretty">{children}</p>;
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
        "border-l-4 py-1 pl-3 text-[0.98rem]",
        tone === "error" && "border-danger text-danger",
        tone === "success" && "border-mark",
        tone === "info" && "border-line text-muted",
      )}
    >
      {children}
    </p>
  );
}
