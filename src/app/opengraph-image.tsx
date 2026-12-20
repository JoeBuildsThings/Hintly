import { ImageResponse } from "next/og";

export const alt = "Hintly: anonymous messages from one link you share";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link preview for WhatsApp, Instagram, X and others. Built once at build time. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#f7f6f2",
        color: "#1b1915",
        padding: "72px 80px",
      }}
    >
      <div style={{ display: "flex", fontSize: 44, fontWeight: 700, letterSpacing: "0.02em" }}>
        HINTLY
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: 84,
            fontWeight: 700,
            lineHeight: 1.02,
            letterSpacing: "-0.04em",
            maxWidth: 900,
          }}
        >
          Let people tell you what they really think.
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 40,
            borderLeft: "8px solid #f1b241",
            paddingLeft: 28,
            fontSize: 34,
            color: "#5e584e",
          }}
        >
          One link. Anonymous messages. A private inbox.
        </div>
      </div>
    </div>,
    size,
  );
}
