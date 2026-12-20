import type { ReactNode } from "react";

import { cx } from "@/components/ui";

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
