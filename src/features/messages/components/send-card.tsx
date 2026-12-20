import type { ReactNode } from "react";

import { HintlyCard } from "@/components/hintly-card";
import { cx } from "@/components/ui";

/**
 * The card the send page is built on. The writing area has no border of its
 * own, so the card takes the focus outline (and the error outline).
 */
export function SendCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <HintlyCard
      className={cx(
        "settle outline-offset-4 transition-[outline-color] duration-(--duration-quick)",
        "has-[textarea:focus]:outline-3 has-[textarea:focus]:outline-mark",
        // The stage's danger red: the card's own (light) red is too dark on graphite.
        "has-[textarea[aria-invalid=true]]:outline-3 has-[textarea[aria-invalid=true]]:outline-[#ff7f70]",
        className,
      )}
    >
      {children}
    </HintlyCard>
  );
}
