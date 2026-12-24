import { characters } from "./fit";

/*
 * The owner's reply. It is typed in the story composer and only ever drawn
 * into the image on the device: it is never sent to the server or stored.
 */

/** Longest reply, in characters as a reader counts them (emoji count once). */
export const ANSWER_MAX_LENGTH = 200;

/** The reply to draw, or null when there is none. */
export function answerText(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return characters(trimmed).slice(0, ANSWER_MAX_LENGTH).join("").trimEnd();
}
