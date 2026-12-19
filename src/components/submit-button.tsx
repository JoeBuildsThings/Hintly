"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { Spinner, buttonStyles, cx } from "./ui";

export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  className,
}: {
  children: ReactNode;
  pendingLabel: string;
  variant?: keyof typeof buttonStyles;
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
      {pending ? (
        <>
          <Spinner className="text-[0.9em]" />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
