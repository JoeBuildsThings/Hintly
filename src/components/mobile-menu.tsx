"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { signOut } from "@/features/auth/actions";

import { cx } from "./ui";
import { useBumpOnIncrease } from "./use-bump-on-increase";

const itemStyles =
  "flex min-h-12 items-center justify-between rounded-control px-3 font-bold transition-colors duration-(--duration-quick) hover:bg-sunk aria-[current=page]:text-mark-ink";

/**
 * Signed-in navigation below 640px. Rendered on the server like any Client
 * Component, closed, so there is nothing to hydrate differently. Closes on
 * Escape, outside click, link activation and route change.
 */
export function MobileMenu({
  unreadCount,
  current,
}: {
  unreadCount: number;
  current?: "inbox" | "settings";
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const dotRef = useBumpOnIncrease<HTMLSpanElement>("menu-dot", unreadCount);

  // A completed navigation closes the menu, whatever started it.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    // A press or keyboard focus anywhere outside the menu closes it, so an
    // open panel never sits over content the user has moved on to.
    function onOutside(event: Event) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="sm:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex min-h-11 items-center gap-2.5 rounded-control border border-edge px-3.5 font-bold transition-[background-color,opacity,scale] duration-(--duration-quick) hover:bg-raised motion-safe:active:scale-[0.97] motion-reduce:active:opacity-75"
      >
        Menu
        {/* Two bars that slide together and fold into a cross. Both sit on the
            centre line and move with translate and rotate only (composited),
            never with top. With reduced motion they change without moving. */}
        <span aria-hidden="true" className="relative block h-3 w-4">
          <span
            className={cx(
              "absolute top-[5px] left-0 h-0.5 w-4 rounded-full bg-current transition-[translate,rotate] duration-(--duration-base) ease-(--ease-out-soft) motion-reduce:transition-none",
              open ? "rotate-45" : "-translate-y-[3px]",
            )}
          />
          <span
            className={cx(
              "absolute top-[5px] left-0 h-0.5 w-4 rounded-full bg-current transition-[translate,rotate] duration-(--duration-base) ease-(--ease-out-soft) motion-reduce:transition-none",
              open ? "-rotate-45" : "translate-y-[3px]",
            )}
          />
        </span>
        {unreadCount > 0 && !open ? (
          <span
            ref={dotRef}
            aria-hidden="true"
            className="absolute -top-1 -right-1 size-2.5 rounded-full bg-mark"
          />
        ) : null}
        {unreadCount > 0 ? <span className="sr-only">, {unreadCount} unread</span> : null}
      </button>

      <nav
        id={panelId}
        aria-label="Main"
        // Hidden from everyone when closed, but kept mounted so it can animate.
        inert={!open}
        data-open={open}
        className={cx(
          "absolute inset-x-5 top-[calc(100%-0.25rem)] z-20 origin-top rounded-card border border-edge bg-raised p-2 shadow-[0_16px_36px_-16px_rgb(0_0_0/0.22)] dark:shadow-[0_18px_40px_-12px_rgb(0_0_0/0.7)]",
          // Tailwind v4 writes translate and scale as their own properties, so
          // those are what transition. Reduced motion: a quicker fade only.
          "transition-[opacity,translate,scale,visibility] duration-(--duration-base) ease-(--ease-out-soft) motion-reduce:duration-(--duration-quick)",
          "data-[open=false]:invisible data-[open=false]:opacity-0 motion-safe:data-[open=false]:-translate-y-2 motion-safe:data-[open=false]:scale-[0.97]",
        )}
      >
        <ul>
          <li>
            <Link
              href="/inbox"
              aria-current={current === "inbox" ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={itemStyles}
            >
              Inbox
              {unreadCount > 0 ? (
                <span className="rounded-full bg-mark px-2 text-[0.82rem] font-bold text-on-mark tabular-nums">
                  {unreadCount}
                  <span className="sr-only"> unread</span>
                </span>
              ) : null}
            </Link>
          </li>
          <li>
            <Link
              href="/settings"
              aria-current={current === "settings" ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={itemStyles}
            >
              Settings
            </Link>
          </li>
          <li className="mt-1 border-t border-line pt-1">
            <form action={signOut}>
              <button type="submit" className={cx(itemStyles, "w-full cursor-pointer text-muted")}>
                Sign out
              </button>
            </form>
          </li>
        </ul>
      </nav>
    </div>
  );
}
