import { cx } from "./ui";

/** Shapes only: no fake text. Second-line widths, so rows do not look stamped. */
const WIDTHS = ["88%", "64%", "76%", "52%", "82%", "70%"];

/**
 * The one loading state in the app: rows, in the same box as a real one, so
 * the list lands exactly where its placeholder was. Announced once.
 */
export function RowsSkeleton({ label, className }: { label: string; className?: string }) {
  return (
    <>
      <p role="status" className="sr-only">
        {label}
      </p>
      <ul aria-hidden="true" className={cx("skeleton grid gap-1.5", className)}>
        {WIDTHS.map((width) => (
          <li key={width} className="row-plain">
            <div className="row-text !block">
              <i className="mt-1.5 w-[94%]" />
              <i className="mt-3" style={{ width }} />
            </div>
            <div className="row-meta">
              <i className="w-16" />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
