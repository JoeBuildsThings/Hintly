import { type Measure, characters, fitText } from "./fit";

/*
 * The owner's answer, drawn on the story under the message card. It is typed
 * on the message page and only ever drawn into the image on the device: it is
 * never sent to the server or stored.
 */

/** Longest answer, in characters as a reader counts them (emoji count once). */
export const ANSWER_MAX_LENGTH = 200;
/** The answer is as wide as the card (900) less a little air each side. */
export const ANSWER_WIDTH = 860;
export const ANSWER_HEIGHT = 480;
export const ANSWER_LINE_HEIGHT = 1.15;
/** With an answer, the message keeps this much height inside the card. */
export const STORY_TEXT_HEIGHT_WITH_ANSWER = 560;
/** Space between the card and the answer. */
export const STORY_GAP = 70;

const STORY_HEIGHT = 1920;
const ANSWER_SIZES = Array.from({ length: (72 - 36) / 4 + 1 }, (_, index) => 72 - index * 4);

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

/** Centres the card, and the answer below it, as one block on the story. */
export function placeStory(
  cardHeight: number,
  answerHeight: number,
): { cardTop: number; answerTop: number | null } {
  if (answerHeight <= 0) {
    return { cardTop: Math.round((STORY_HEIGHT - cardHeight) / 2), answerTop: null };
  }
  const cardTop = Math.round((STORY_HEIGHT - (cardHeight + STORY_GAP + answerHeight)) / 2);
  return { cardTop, answerTop: cardTop + cardHeight + STORY_GAP };
}
