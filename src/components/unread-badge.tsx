"use client";

import { useBumpOnIncrease } from "./use-bump-on-increase";

/** Unread count next to "Inbox". Bumps only when the count goes up. */
export function UnreadBadge({ count }: { count: number }) {
  const ref = useBumpOnIncrease<HTMLSpanElement>("nav-badge", count);
  return (
    <span
      ref={ref}
      className="ml-1.5 inline-block min-w-[1.7em] rounded-full bg-mark px-1.5 py-px text-center text-[0.8rem] leading-[1.35] font-bold text-on-mark tabular-nums"
    >
      <span className="sr-only">, </span>
      {count}
      <span className="sr-only"> unread</span>
    </span>
  );
}
