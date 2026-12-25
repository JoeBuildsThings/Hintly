"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Swap, buttonStyles, cx } from "./ui";

/** Submits its form. Both labels share one cell, so it never changes size. */
export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  icon,
  className,
}: {
  children: ReactNode;
  pendingLabel: string;
  variant?: keyof typeof buttonStyles;
  icon?: ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={cx(buttonStyles[variant], className)}
    >
      {pending ? <span aria-hidden="true" className="spinner text-[0.95em]" /> : icon}
      <Swap
        show={pending ? "pending" : "idle"}
        labels={{ idle: children, pending: pendingLabel }}
      />
    </button>
  );
}
