"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { cx } from "./ui";

type Theme = "light" | "dark";

const STORAGE_KEY = "hintly-theme";
/** Keep in step with --color-paper for each theme in globals.css. */
const THEME_COLOR: Record<Theme, string> = { light: "#f7f6f2", dark: "#121110" };

const listeners = new Set<() => void>();

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
  for (const listener of listeners) listener();
}

/**
 * Light and dark switch. The theme lives on <html data-theme>, so both icons
 * are rendered and CSS shows the right one: no hydration mismatch and no
 * flash. Switching reveals the new theme as a circle growing from the button
 * (View Transitions); with reduced motion, or without the API, it swaps
 * instantly.
 */
export function ThemeToggle({ className }: { className?: string }) {
  // The server cannot know the saved theme, so it renders "light" and the
  // pressed state corrects itself right after hydration.
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as Theme);
  const dark = theme === "dark";

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = readTheme() === "dark" ? "light" : "dark";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof document.startViewTransition !== "function") {
      applyTheme(next);
      return;
    }

    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    const root = document.documentElement;
    root.dataset.themeSwitch = "";
    const transition = document.startViewTransition(() => flushSync(() => applyTheme(next)));
    transition.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          {
            duration: 420,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        ),
      )
      .catch(() => {});
    transition.finished.finally(() => delete root.dataset.themeSwitch);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label="Dark mode"
      className={cx(
        "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink transition-[background-color,scale,opacity] duration-(--duration-quick) hover:bg-sunk motion-safe:active:scale-[0.94] motion-reduce:active:opacity-75",
        className,
      )}
    >
      {/* Moon in light mode (switch to dark), sun in dark mode. */}
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-[19px] dark:hidden"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="hidden size-[19px] dark:block"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </svg>
    </button>
  );
}
