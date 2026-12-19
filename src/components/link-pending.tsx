"use client";

import { useLinkStatus } from "next/link";

/**
 * Place inside a <Link>. While that link's navigation is pending, a thin
 * amber bar runs along the bottom edge, so a tap is acknowledged at once.
 * Renders nothing otherwise; no layout space is reserved or taken.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={
        pending
          ? "pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left animate-[grow-x_900ms_var(--ease-out-soft)_both] bg-mark"
          : "hidden"
      }
    />
  );
}
