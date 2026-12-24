"use client";

import { useEffect, useRef, useState } from "react";

import { Swap, buttonStyles, cx } from "@/components/ui";

type Status = "idle" | "copied" | "failed";

/** Copies text and reports it for a moment. Returns [status, copy]. */
function useCopy(text: string): [Status, () => void] {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    let next: Status = "copied";
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      next = "failed";
    }
    setStatus(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2500);
  }
  return [status, () => void copy()];
}

function CopyStatus({ status }: { status: Status }) {
  return (
    <span role="status" className="sr-only">
      {status === "copied" ? "Link copied" : null}
      {status === "failed" ? "The link could not be copied" : null}
    </span>
  );
}

export function CopyLinkButton({
  url,
  variant = "quiet",
  className,
}: {
  url: string;
  variant?: "primary" | "quiet";
  className?: string;
}) {
  const [status, copy] = useCopy(url);
  return (
    <>
      <button type="button" onClick={copy} className={cx(buttonStyles[variant], className)}>
        <Swap
          show={status}
          labels={{ idle: "Copy link", copied: "Copied", failed: "Not copied" }}
        />
      </button>
      <CopyStatus status={status} />
    </>
  );
}

/** The owner's link as one row: tap anywhere on it to copy. */
export function CopyLinkRow({ url, className }: { url: string; className?: string }) {
  const [status, copy] = useCopy(url);
  const display = url.replace(/^https?:\/\//, "");
  // Wrap after "/u/" rather than inside the name.
  const split = display.lastIndexOf("/u/") + 3;
  return (
    <>
      <button type="button" onClick={copy} className={className}>
        <span className="min-w-0 font-mono text-[0.95rem] tracking-[-0.04em] [overflow-wrap:anywhere]">
          {display.slice(0, split)}
          <wbr />
          {display.slice(split)}
        </span>
        <span className="shrink-0 text-right font-bold">
          <Swap show={status} labels={{ idle: "Copy", copied: "Copied", failed: "Not copied" }} />
        </span>
      </button>
      <CopyStatus status={status} />
    </>
  );
}
