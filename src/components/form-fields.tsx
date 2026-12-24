import type { ComponentProps, ReactNode } from "react";

import { cx } from "./ui";

/*
 * Controls sit on the raised surface with an edge that meets WCAG 1.4.11. On
 * focus the edge turns amber with a soft halo; the global outline is
 * replaced, not stacked.
 *
 * No form in the app moves when an error appears: every field keeps a line of
 * its own underneath, and a hint, an error or a message for the whole form
 * takes that line. The last field's line is two rows tall and doubles as the
 * space above the button.
 */
const inputStyles =
  "block min-h-13 w-full min-w-0 rounded-control border border-edge bg-raised px-4 text-[1rem] text-ink caret-mark-ink placeholder:text-muted hover:border-muted focus:border-mark-ink focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-mark)_24%,transparent)] focus-visible:outline-none aria-[invalid=true]:border-danger";

function FieldLine({
  id,
  problem,
  hint,
  last,
}: {
  id: string;
  problem?: string;
  hint?: ReactNode;
  last?: boolean;
}) {
  return (
    <div id={id} className={cx("pt-1.5 text-[0.9rem] leading-5", last ? "min-h-16" : "min-h-10")}>
      {problem ? (
        <p key={problem} role="alert" className="enter font-semibold text-danger">
          {problem}
        </p>
      ) : hint ? (
        <p className="text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

type FieldProps = {
  name: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  /** A message for the whole form, shown on this field's line. */
  formError?: string;
  /** The last thing before the button. */
  last?: boolean;
  /** A button beside the input. */
  trailing?: ReactNode;
  children?: never;
} & Omit<ComponentProps<"input">, "name" | "children">;

/** Labelled input with its line wired up for assistive technology. */
export function Field({
  name,
  label,
  hint,
  error,
  formError,
  last,
  trailing,
  className,
  id,
  ...inputProps
}: FieldProps) {
  const inputId = id ?? `field-${name}`;
  const lineId = `${inputId}-line`;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="block pb-2 text-[0.95rem] font-bold">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={lineId}
          className={inputStyles}
          {...inputProps}
        />
        {trailing}
      </div>
      <FieldLine id={lineId} problem={error ?? formError} hint={hint} last={last} />
    </div>
  );
}

type CheckboxProps = {
  name: string;
  label: string;
  error?: string;
  formError?: string;
  last?: boolean;
  children?: never;
} & Omit<ComponentProps<"input">, "name" | "children" | "type">;

/**
 * Labelled checkbox. The whole row is the label, so the tap target is at
 * least 44px tall even though the box itself is small. The native input is
 * kept (keyboard, forms, screen readers) and only restyled; when ticked, the
 * box fills and its tick draws itself.
 */
export function Checkbox({
  name,
  label,
  error,
  formError,
  last,
  className,
  id,
  ...inputProps
}: CheckboxProps) {
  const inputId = id ?? `field-${name}`;
  const lineId = `${inputId}-line`;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="flex min-h-11 items-center gap-3">
        <span className="relative grid size-6 shrink-0 place-items-center">
          <input
            id={inputId}
            name={name}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={lineId}
            className="peer size-6 cursor-pointer appearance-none rounded-[7px] border border-edge bg-raised checked:animate-pop checked:border-ink checked:bg-ink hover:border-muted aria-[invalid=true]:border-danger"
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
        <span className="text-[0.95rem] font-bold">{label}</span>
      </label>
      <FieldLine id={lineId} problem={error ?? formError} last={last} />
    </div>
  );
}
