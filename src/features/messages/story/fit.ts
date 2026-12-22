import { lineHeightFor, noteType } from "../note/type";

/*
 * The story draws the note from the message page, 900px wide on 1080. One
 * cqi of the note on screen is STORY_UNIT here, so the two keep one layout.
 */
export const STORY_UNIT = 9;
/** Width of the text column, inside 7 units of padding each side. */
export const STORY_TEXT_WIDTH = 86 * STORY_UNIT;
/** Height the message may fill on the 1920px story. */
export const STORY_TEXT_HEIGHT = 1000;
/** Smallest text that still reads in a story. */
const SMALLEST = 40;

/** Vertical parts of the note, matching .note in globals.css. */
export const NOTE_LAYOUT = {
  padTop: 58,
  row: 77,
  rowGap: 7,
  textTop: 63,
  textBottom: 81,
  mark: 50,
  padBottom: 87,
  minHeight: 118 * STORY_UNIT,
} as const;

/** Height of the whole note around a message this tall. */
export function noteHeight(textHeight: number): number {
  const { padTop, row, rowGap, textTop, textBottom, mark, padBottom, minHeight } = NOTE_LAYOUT;
  const parts = padTop + row * 2 + rowGap + textTop + textHeight + textBottom + mark + padBottom;
  return Math.max(minHeight, Math.ceil(parts));
}

export function storyLineHeight(size: number): number {
  return lineHeightFor(size / STORY_UNIT);
}

export type Measure = (text: string) => number;

let segmenter: Intl.Segmenter | null | undefined;

/** Splits into what a reader sees as characters, so emoji stay whole. */
export function characters(text: string): string[] {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
        : null;
  }
  if (!segmenter) return Array.from(text);
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

/** Splits a word wider than the line into pieces that fit, by character. */
function breakWord(word: string, maxWidth: number, measure: Measure): string[] {
  const pieces: string[] = [];
  let piece = "";
  for (const character of characters(word)) {
    if (piece && measure(piece + character) > maxWidth) {
      pieces.push(piece);
      piece = character;
    } else {
      piece += character;
    }
  }
  if (piece) pieces.push(piece);
  return pieces;
}

/** Wraps text to lines no wider than maxWidth, keeping its own line breaks. */
export function wrapText(text: string, maxWidth: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/ +/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      if (measure(word) <= maxWidth) {
        line = word;
      } else {
        const pieces = breakWord(word, maxWidth, measure);
        line = pieces.pop() ?? "";
        lines.push(...pieces);
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Ends a line with an ellipsis, trimming characters until it fits. */
function withEllipsis(line: string, maxWidth: number, measure: Measure): string {
  const kept = characters(line.trimEnd());
  while (kept.length && measure(`${kept.join("")}…`) > maxWidth) {
    kept.pop();
  }
  return `${kept.join("")}…`;
}

export type FitOptions = {
  /** Font sizes to try, largest first. */
  sizes: number[];
  maxWidth: number;
  maxHeight: number;
  /** Line height as a multiple of the size, which it may depend on. */
  lineHeight: number | ((size: number) => number);
};

/**
 * Picks the largest size at which the text fits the box, and its lines. If it
 * does not fit even at the smallest size, the last line ends with "…".
 */
export function fitText(
  text: string,
  measureAt: (size: number) => Measure,
  { sizes, maxWidth, maxHeight, lineHeight }: FitOptions,
): { size: number; lines: string[] } {
  const smallest = sizes.at(-1) ?? 1;
  for (const size of sizes) {
    const measure = measureAt(size);
    const leading = typeof lineHeight === "number" ? lineHeight : lineHeight(size);
    const maxLines = Math.max(1, Math.floor(maxHeight / (size * leading)));
    const lines = wrapText(text, maxWidth, measure);
    if (lines.length <= maxLines) return { size, lines };
    if (size === smallest) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = withEllipsis(kept[maxLines - 1] ?? "", maxWidth, measure);
      return { size, lines: kept };
    }
  }
  return { size: smallest, lines: [] };
}

/**
 * The message's size and lines on the story: the size the note has on screen,
 * or the next one down (to 40) that really fits once measured. If it does not
 * fit even at 40, the last line ends with "…". With an answer over the note's
 * edge, the message gets less height (maxHeight).
 */
export function fitStory(
  text: string,
  measureAt: (size: number) => Measure,
  options: { maxHeight?: number } = {},
): { size: number; lines: string[] } {
  const sizes: number[] = [];
  // Not rounded: half a pixel is enough to push a word onto the next line.
  for (let size = noteType(text).size * STORY_UNIT; size > SMALLEST; size -= 4) {
    sizes.push(size);
  }
  return fitText(text, measureAt, {
    sizes: [...sizes, SMALLEST],
    maxWidth: STORY_TEXT_WIDTH,
    maxHeight: options.maxHeight ?? STORY_TEXT_HEIGHT,
    lineHeight: storyLineHeight,
  });
}
