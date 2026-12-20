import { z } from "zod";

/** Which messages the inbox lists: everything, or only messages not yet opened. */
export type InboxFilter = "all" | "unread";

const inboxFilterSchema = z.enum(["all", "unread"]).catch("all");

/** Reads the `show` search parameter. Anything unexpected means "all". */
export function parseInboxFilter(value: unknown): InboxFilter {
  return inboxFilterSchema.parse(value);
}
