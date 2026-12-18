import type { ComponentProps, ReactNode } from "react";

import { cx } from "./ui";

export const inputStyles =
  "block w-full rounded-[10px] border border-line bg-raised px-3.5 py-2.5 text-[1rem] text-ink placeholder:text-muted/70 aria-[invalid=true]:border-danger";

type FieldProps = {
  name: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children?: never;
} & Omit<ComponentProps<"input">, "name" | "children">;

/** Labelled input with hint and error text wired up for assistive technology. */
export function Field({ name, label, hint, error, className, id, ...inputProps }: FieldProps) {
  const inputId = id ?? `field-${name}`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={cx("space-y-1.5", className)}>
      <label htmlFor={inputId} className="block font-bold">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-[0.92rem] text-muted">
          {hint}
        </p>
      ) : null}
      <input
        id={inputId}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        className={inputStyles}
        {...inputProps}
      />
      {error ? (
        <p id={errorId} className="text-[0.92rem] font-bold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
