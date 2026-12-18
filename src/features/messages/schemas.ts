import { z } from "zod";

export const MESSAGE_MAX_LENGTH = 1000;

/**
 * Counts Unicode code points, matching PostgreSQL's char_length(), so the
 * application and the database agree on the limit (an emoji counts as one).
 */
export function countCharacters(value: string): number {
  return Array.from(value).length;
}

export const messageBodySchema = z
  .string({ error: "Write a message before sending." })
  .trim()
  .min(1, { error: "Write a message before sending." })
  .refine((value) => countCharacters(value) <= MESSAGE_MAX_LENGTH, {
    error: `Keep your message under ${MESSAGE_MAX_LENGTH} characters.`,
  });

export const messageIdSchema = z.uuid({ error: "Unknown message." });

/** Matches `messages.created_at` values used as an inbox pagination cursor. */
export const inboxCursorSchema = z.iso.datetime({ offset: true });
