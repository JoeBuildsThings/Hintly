import type { ComponentProps, ReactNode } from "react";

import { cx } from "./ui";

/*
 * Controls sit slightly below the page (sunk) with a 3.6:1 edge, so their
 * boundary meets WCAG 1.4.11. On focus the edge turns amber and a soft amber
 * halo appears; the global outline is replaced, not stacked. The change is
 * instant on purpose: animating a border or shadow repaints the field on
 * every frame, which costs more than it adds on slower phones.
 */
const fieldBase =
  "block w-full border border-edge bg-sunk text-ink caret-mark-ink placeholder:text-muted/80 hover:border-muted focus:border-mark-ink focus:bg-raised focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-mark)_22%,transparent)] focus-visible:outline-none aria-[invalid=true]:border-danger aria-[invalid=true]:focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-danger)_22%,transparent)]";

export const inputStyles = `${fieldBase} rounded-control px-3.5 py-2.5 text-[1rem]`;

export const textareaStyles = `${fieldBase} resize-y rounded-control px-4 py-3.5 text-[1.1rem] leading-relaxed`;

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
      <label htmlFor={inputId} className="block text-[0.98rem] font-bold">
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
        <p id={errorId} className="enter text-[0.92rem] font-bold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type CheckboxProps = {
  name: string;
  label: string;
  error?: string;
  children?: never;
} & Omit<ComponentProps<"input">, "name" | "children" | "type">;

/**
 * Labelled checkbox. The whole row is the label, so the tap target is at
 * least 44px tall even though the box itself is small. The native input is
 * kept (keyboard, forms, screen readers) and only restyled; when ticked, the
 * box fills and its tick draws itself, the same stroke as "Copied". The SVG
 * is shown by `peer-checked`, so each tick restarts the drawing.
 */
export function Checkbox({ name, label, error, className, id, ...inputProps }: CheckboxProps) {
  const inputId = id ?? `field-${name}`;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={cx("space-y-1.5", className)}>
      <label htmlFor={inputId} className="flex min-h-11 cursor-pointer items-center gap-3">
        <span className="relative grid size-6 shrink-0 place-items-center">
          <input
            id={inputId}
            name={name}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className="peer size-6 cursor-pointer appearance-none rounded-[6px] border border-edge bg-sunk checked:animate-pop checked:border-ink checked:bg-ink hover:border-muted aria-[invalid=true]:border-danger"
            {...inputProps}
          />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            aria-hidden="true"
            className="pointer-events-none absolute hidden size-4 text-paper peer-checked:block"
          >
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              pathLength="1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="draw [--draw-delay:60ms]"
            />
          </svg>
        </span>
        <span className="text-[0.98rem] font-bold">{label}</span>
      </label>
      {error ? (
        <p id={errorId} className="enter text-[0.92rem] font-bold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
