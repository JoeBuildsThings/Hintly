import { useId } from "react";

import { cx } from "../ui";
import geometry from "./logo-geometry.json";

/*
 * Hintly's logo, drawn inline from the traced brand geometry (the same file
 * the favicon and app icons are generated from), so it is crisp at any size
 * and costs no extra request.
 *
 * Colour: capsules and lettering use currentColor, so the logo follows the
 * surrounding text colour and works on dark and light surfaces alike. The
 * bar uses the brand amber (`tone="brand"`) or currentColor (`tone="mono"`).
 * The gap around the bar is a true cut-out (an SVG mask), not a painted
 * background, so it is correct on any surface.
 */

const { symbol, wordmark, lockup } = geometry;

function SymbolShapes({ maskId, tone }: { maskId: string; tone: "brand" | "mono" }) {
  const pad = symbol.knockout + 6;
  return (
    <>
      <mask
        id={maskId}
        maskUnits="userSpaceOnUse"
        x={-pad}
        y={-pad}
        width={symbol.width + pad * 2}
        height={symbol.height + pad * 2}
      >
        <rect
          x={-pad}
          y={-pad}
          width={symbol.width + pad * 2}
          height={symbol.height + pad * 2}
          fill="#fff"
        />
        <path
          d={symbol.bar}
          fill="#000"
          stroke="#000"
          strokeWidth={symbol.knockout * 2}
          strokeLinejoin="round"
        />
      </mask>
      <g fill="currentColor" mask={`url(#${maskId})`}>
        {symbol.pills.map((pill) => (
          <rect
            key={pill.x}
            x={pill.x}
            y={pill.y}
            width={pill.width}
            height={pill.height}
            rx={pill.radius}
          />
        ))}
      </g>
      <path d={symbol.bar} fill={tone === "brand" ? "var(--color-mark)" : "currentColor"} />
    </>
  );
}

export function Logo({
  variant = "lockup",
  tone = "brand",
  title,
  className,
}: {
  /** "lockup": symbol and HINTLY. "symbol": the H mark alone. */
  variant?: "lockup" | "symbol";
  tone?: "brand" | "mono";
  /**
   * Accessible name. Leave empty when the logo sits inside something already
   * labelled (such as a link named "Hintly home"); it is then hidden.
   */
  title?: string;
  className?: string;
}) {
  // Each instance needs its own mask id; useId is stable across server and client.
  const maskId = `hintly-cut-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const isLockup = variant === "lockup";
  const width = isLockup ? lockup.width : symbol.width;
  const height = isLockup ? lockup.height : symbol.height;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cx("block shrink-0", className)}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
      focusable="false"
    >
      <SymbolShapes maskId={maskId} tone={tone} />
      {isLockup ? (
        <g fill="currentColor" transform={`translate(${wordmark.x} ${wordmark.y})`}>
          {wordmark.paths.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      ) : null}
    </svg>
  );
}
