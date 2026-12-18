"use client";

import { useState } from "react";

import { buttonStyles, cx } from "@/components/ui";

/** Shows the share link with a copy button. Works without JavaScript as plain text. */
export function CopyLink({ url, emphasis = false }: { url: string; emphasis?: boolean }) {
  const [copied, setCopied] = useState(false);
  const display = url.replace(/^https?:\/\//, "");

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
          "font-display font-bold tracking-[-0.02em] break-all underline decoration-mark decoration-4 underline-offset-[6px]",
          emphasis ? "text-[1.5rem] sm:text-[1.8rem]" : "text-[1.15rem]",
        )}
      >
        {display}
      </a>
      <button type="button" onClick={copy} className={buttonStyles.quiet}>
        {copied ? "Copied" : "Copy link"}
      </button>
      <span role="status" className="sr-only">
        {copied ? "Link copied to clipboard" : ""}
      </span>
    </div>
  );
}
