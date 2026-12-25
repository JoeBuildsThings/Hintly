"use client";

import { useBumpOnIncrease } from "./use-bump-on-increase";

/**
 * Unread count beside "Inbox". The only badge in the app, because something
 * waiting is the only exception worth one. Bumps when the count goes up.
 */
export function UnreadBadge({ count }: { count: number }) {
  const ref = useBumpOnIncrease<HTMLSpanElement>("nav-badge", count);
  return (
    <span
      ref={ref}
      className="grid h-5 min-w-5 place-items-center rounded-full bg-mark px-1.5 font-mono text-[0.75rem] leading-none font-bold text-on-mark"
    >
      <span>
        <span className="sr-only">, </span>
        {count > 99 ? "99+" : count}
        <span className="sr-only"> unread</span>
      </span>
    </span>
  );
}
