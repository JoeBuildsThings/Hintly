import { z } from "zod";

/**
 * Inbox pagination cursor: the position of the last message on a page, as
 * its `created_at` and `id`. Messages are ordered by both (newest first, then
 * id), so the cursor is unique even when several messages share a timestamp,
 * and the next page starts exactly after it.
 *
 * In URLs it is one opaque `before` parameter: `<created_at>_<id>`. Neither
 * part can contain `_` (an ISO 8601 timestamp and a UUID), so the split is
 * unambiguous. Both parts are validated before they reach a query.
 */
export type InboxCursor = { createdAt: string; id: string };

const SEPARATOR = "_";
// An ISO timestamp with offset and microseconds (32) + "_" + a UUID (36).
const MAX_LENGTH = 80;

const partsSchema = z.object({
  createdAt: z.iso.datetime({ offset: true }),
  id: z.uuid(),
});

export function encodeInboxCursor(cursor: InboxCursor): string {
  return `${cursor.createdAt}${SEPARATOR}${cursor.id}`;
}

/** The cursor in `value`, or null if it is missing or malformed. */
export function parseInboxCursor(value: unknown): InboxCursor | null {
  if (typeof value !== "string" || value.length > MAX_LENGTH) {
    return null;
  }
  const parts = value.split(SEPARATOR);
  if (parts.length !== 2) {
    return null;
  }
  const parsed = partsSchema.safeParse({ createdAt: parts[0], id: parts[1] });
  return parsed.success ? parsed.data : null;
}
