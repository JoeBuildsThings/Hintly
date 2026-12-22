import { type Measure, characters, fitText } from "./fit";

/*
 * The owner's answer, drawn on the story as a slip over the note's corner. It is typed
 * on the message page and only ever drawn into the image on the device: it is
 * never sent to the server or stored.
 */

/** Longest answer, in characters as a reader counts them (emoji count once). */
export const ANSWER_MAX_LENGTH = 200;
/** The text on the slip, inside its padding (see .slip in globals.css). */
export const ANSWER_WIDTH = 648;
export const ANSWER_HEIGHT = 440;
export const ANSWER_LINE_HEIGHT = 1.18;
export const SLIP_PAD_X = 45;
export const SLIP_PAD_Y = 42;
/** How far the slip lies over the note's bottom edge. */
export const SLIP_OVERLAP = 31;
/** With an answer, the message keeps this much height on the note. */
export const STORY_TEXT_HEIGHT_WITH_ANSWER = 560;

const STORY_HEIGHT = 1920;
const ANSWER_SIZES = [56, 52, 48, 44, 40];

/** The answer to draw, or null when there is none. */
export function answerText(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return characters(trimmed).slice(0, ANSWER_MAX_LENGTH).join("").trimEnd();
}

export function fitAnswer(
  text: string,
  measureAt: (size: number) => Measure,
): { size: number; lines: string[] } {
  return fitText(text, measureAt, {
    sizes: ANSWER_SIZES,
    maxWidth: ANSWER_WIDTH,
    maxHeight: ANSWER_HEIGHT,
    lineHeight: ANSWER_LINE_HEIGHT,
  });
}

/** Centres the note, and the slip over its bottom edge, as one block. */
export function placeStory(
  noteHeight: number,
  slipHeight: number,
): { noteTop: number; slipTop: number | null } {
  if (slipHeight <= 0) {
    return { noteTop: Math.round((STORY_HEIGHT - noteHeight) / 2), slipTop: null };
  }
  const noteTop = Math.round((STORY_HEIGHT - (noteHeight + slipHeight - SLIP_OVERLAP)) / 2);
  return { noteTop, slipTop: noteTop + noteHeight - SLIP_OVERLAP };
}
