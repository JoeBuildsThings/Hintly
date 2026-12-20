import type { ReactNode } from "react";

import { cx } from "@/components/ui";
import { monogram } from "@/features/profiles/monogram";

/**
 * The raised note the send page is built on: the same card craft as a message
 * on /inbox/[id], with its amber edge. The writing area has no border of
 * its own, so the card takes its focus ring.
 */
export function SendCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "settle relative overflow-hidden rounded-2xl border border-line bg-raised py-5 pr-5 pl-6 transition-[border-color,box-shadow] duration-(--duration-quick) sm:py-7 sm:pr-7 sm:pl-8",
        "has-[textarea:focus]:border-mark-ink has-[textarea:focus]:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-mark)_22%,transparent)]",
        "has-[textarea[aria-invalid=true]]:border-danger",
        className,
      )}
    >
      <span aria-hidden="true" className="absolute top-0 bottom-0 left-0 w-[3px] bg-mark" />
      {children}
    </div>
  );
}

/** Monogram, @username as the page heading, and the display name. */
export function SendCardHeader({
  username,
  displayName,
}: {
  username: string;
  displayName: string | null;
}) {
  return (
    <div className="flex items-center gap-4">
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center rounded-full bg-mark font-display text-[1.35rem] font-bold text-on-mark"
      >
        {monogram(displayName, username)}
      </span>
      <div className="min-w-0">
        {/* Shrinks with the name's length (0.66em covers a typical Bricolage
            bold glyph); overflow-wrap remains the fallback for the widest names. */}
        <h1
          className="font-display leading-[1.02] font-bold tracking-[-0.035em] [overflow-wrap:anywhere]"
          style={{
            fontSize: `max(1.25rem, min(2.4rem, calc((min(100vw, 42rem) - 9.5rem) / ${(username.length + 1) * 0.66})))`,
          }}
        >
          @{username}
        </h1>
        {displayName ? <p className="mt-0.5 text-muted">{displayName}</p> : null}
      </div>
    </div>
  );
}
