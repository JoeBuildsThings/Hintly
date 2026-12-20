"use client";

import { useState } from "react";

import { buttonStyles, cx } from "@/components/ui";

/** Shows the share link with a copy button. Works without JavaScript as plain text. */
export function CopyLink({ url, emphasis = false }: { url: string; emphasis?: boolean }) {
  const [copied, setCopied] = useState(false);
  const display = url.replace(/^https?:\/\//, "");
  // Wrap after "/u/" rather than inside the name.
  const split = display.lastIndexOf("/u/") + 3;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={url}
        className={cx(
          "font-display font-bold tracking-[-0.02em] [overflow-wrap:anywhere] underline decoration-mark-ink/50 decoration-2 underline-offset-[7px] transition-[text-decoration-color] duration-(--duration-quick) hover:decoration-mark-ink",
          emphasis ? "text-[1.5rem] sm:text-[1.8rem]" : "text-[1.15rem]",
        )}
      >
        {split > 2 ? (
          <>
            {display.slice(0, split)}
            <wbr />
            {display.slice(split)}
          </>
        ) : (
          display
        )}
      </a>
      <button
        type="button"
        onClick={copy}
        className={cx(
          buttonStyles.quiet,
          copied &&
            "border-mark-ink/60 bg-mark/15 text-mark-ink hover:border-mark-ink hover:bg-mark/20",
        )}
      >
        {/* Both labels share one grid cell so the button never changes width. */}
        <span className="grid">
          <span
            aria-hidden={copied}
            className={cx(
              "col-start-1 row-start-1 transition-opacity duration-(--duration-quick)",
              copied && "opacity-0",
            )}
          >
            Copy link
          </span>
          <span
            aria-hidden={!copied}
            className={cx(
              "col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5",
              copied ? "animate-pop" : "invisible",
            )}
          >
            <svg
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              aria-hidden="true"
            >
              {/* Remounted on each copy, so the tick draws again. */}
              {copied ? (
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  pathLength="1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="draw [--draw-delay:80ms]"
                />
              ) : null}
            </svg>
            Copied
          </span>
        </span>
      </button>
      <span role="status" className="sr-only">
        {copied ? "Link copied to clipboard" : ""}
      </span>
    </div>
  );
}
