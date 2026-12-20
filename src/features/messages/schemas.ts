import { z } from "zod";

import { cleanText, hasVisibleText } from "@/lib/text";

export const MESSAGE_MAX_LENGTH = 2000;

/**
 * Counts Unicode code points, matching PostgreSQL's char_length(), so the
 * application and the database agree on the limit (an emoji counts as one).
 */
export function countCharacters(value: string): number {
  return Array.from(value).length;
}

export const messageBodySchema = z
  .string({ error: "Write a message before sending." })
  .transform((value) => cleanText(value, { multiline: true }).trim())
  .refine(hasVisibleText, { error: "Write a message before sending." })
  .refine((value) => countCharacters(value) <= MESSAGE_MAX_LENGTH, {
    error: `Keep your message under ${MESSAGE_MAX_LENGTH} characters.`,
  });

export const messageIdSchema = z.uuid({ error: "Unknown message." });
