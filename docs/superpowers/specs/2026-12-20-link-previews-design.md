# Link preview images (part 3)

Approved by Joseph on 2026-12-20.

## Intent

A pasted `/u/name` link should preview as that person's invitation, not a generic card, so people in a chat want to tap it.

## Design

- Per-user preview at `src/app/u/[username]/opengraph-image.tsx`, 1200x630 PNG: warm paper, amber left edge, amber monogram with the display name, "Send @username an anonymous message" in Bricolage Bold, the real H mark with "hintly" at the bottom.
- Shows only what the public page shows. Unknown or invalid usernames get the generic Hintly card with status 200. Paused profiles keep their preview.
- Cached for a day (`revalidate = 86400`).
- The root preview uses the same font and mark.
- Fonts: Bricolage Grotesque Bold and Medium TTF (latin, about 49 KB each) committed under `src/assets/fonts` with the SIL OFL 1.1 licence, read from disk at render.

## Approaches

Fetching the font from Google at render time was rejected: every preview would depend on a third party responding in time.

## Non-goals

No new package, no database, auth or rate-limit change.
