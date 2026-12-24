import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";

import { loadOgFonts } from "./fonts";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = "Hintly: anonymous messages from one link you share";

/** Dark theme colours, as the app opens (see globals.css). */
export const OG_COLORS = {
  paper: "#0c0c0e",
  ink: "#f5f5f7",
  muted: "#a3a3ad",
  note: "#f3eada",
  noteInk: "#1a1510",
} as const;

let markSource: Promise<string> | undefined;

/** The H symbol in ivory with its amber stroke, as a data URL. */
function markDataUrl(): Promise<string> {
  markSource ??= readFile(join(process.cwd(), "public/brand/hintly-symbol.svg")).then(
    (svg) => `data:image/svg+xml;base64,${svg.toString("base64")}`,
  );
  return markSource;
}

/** The dark page, and the Hintly mark at the foot. */
async function OgFrame({ children }: { children: ReactNode }) {
  const mark = await markDataUrl();
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: OG_COLORS.paper,
        color: OG_COLORS.ink,
        padding: "64px 80px 56px",
        fontFamily: "Bricolage Grotesque",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: "auto",
          marginBottom: "auto",
        }}
      >
        {children}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered by next/og, not the browser */}
        <img src={mark} width={32} height={44} alt="" />
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: "0.02em" }}>
          HINTLY
        </div>
      </div>
    </div>
  );
}

/** Renders a preview image in Hintly's frame, font and size. */
export async function renderPreview(
  children: ReactNode,
  headers?: Record<string, string>,
): Promise<ImageResponse> {
  const [frame, fonts] = await Promise.all([OgFrame({ children }), loadOgFonts()]);
  return new ImageResponse(frame, { ...OG_SIZE, fonts, headers });
}

/** The site-wide card, also used for any link that does not resolve to a profile. */
export function genericPreview(headers?: Record<string, string>): Promise<ImageResponse> {
  return renderPreview(
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          fontSize: 88,
          fontWeight: 700,
          lineHeight: 1.0,
          letterSpacing: "-0.04em",
          maxWidth: 920,
        }}
      >
        Let people tell you what they really think.
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 36,
          fontSize: 36,
          fontWeight: 500,
          color: OG_COLORS.muted,
        }}
      >
        One link. Anonymous messages. A private inbox.
      </div>
    </div>,
    headers,
  );
}
