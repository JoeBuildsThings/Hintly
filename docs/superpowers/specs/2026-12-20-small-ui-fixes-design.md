# Small UI fixes (part 1 of the growth and polish work)

Approved by Joseph on 2026-12-20.

## Intent

Clear the small usability faults found in review before the larger growth work (send page card, per-user previews, story cards, landing redesign, prompt links).

## Changes

1. Header buttons: `compactButton` goes from `min-h-10` (40px) to `min-h-11` (44px) to meet the touch target size.
2. Signed-in footer: `/inbox` and `/settings` render the site footer so `/privacy` is always reachable.
3. Inbox filter: All and Unread tabs driven by `?show=unread`. The server parses the value with a schema and treats anything else as All. Keyset paging keeps the filter. The existing partial unread index serves the query, so no migration.
4. Inbox layout: a "Messages" heading separates the share bar from the list.
5. Composer counter: plain zeros instead of the font's slashed zero.

## Non-goals

No schema change, no new dependency, no change to auth, RLS or rate limits.

## Approaches

The filter could be client state or a URL parameter. A URL parameter was chosen: it works without JavaScript, survives reload and back, and keeps filtering on the server.

## Later parts (decided, not built here)

Prompts will each get their own link (`/u/name/q/slug`) rather than one prompt per profile, because Stories stay up for 24 hours and a changed single prompt would break cards already posted.
