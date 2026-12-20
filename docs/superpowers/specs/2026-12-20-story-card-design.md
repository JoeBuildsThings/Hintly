# Shareable message card and story export (part 4)

Approved by Joseph on 2026-12-20.

## Intent

People share anonymous messages they receive, by screenshot or to their Story. Every shared message should carry Hintly's mark and the owner's link, so viewers can send messages of their own.

## Design

- Message page (`/inbox/[id]`): the card gains a footer inside it with the H mark and the owner's link (`host/u/username`), small and muted, so a screenshot carries both.
- "Share to story" button beside Delete. It draws a 1080x1920 PNG in the browser: graphite background `#121110`, amber left edge, small "Anonymous message" label, the message in Bricolage Bold sized to fit (long messages end with an ellipsis), the H mark and the link at the foot.
- Phones with file sharing get the share sheet; other browsers download `hintly-message.png`.
- A line under the button: "This posts their words publicly."

## Approaches

Drawn on the phone with Canvas. Server rendering with next/og was rejected because its font lacks emoji and non-Latin glyphs and would send message characters to Google Fonts. A screenshot library was rejected as a new, flaky dependency.

## Non-goals

No database, auth or rate-limit change. No new dependency. No reply text on the card.
