/** Width of the text inside the story card's amber body (900 less 70 each side). */
export const STORY_TEXT_WIDTH = 760;
/** Height the message may fill inside that body on the 1920px story. */
export const STORY_TEXT_HEIGHT = 1000;
export const STORY_LINE_HEIGHT = 1.18;

const SIZES = Array.from({ length: (88 - 40) / 4 + 1 }, (_, index) => 88 - index * 4);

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
  lineHeight: number;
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
    const maxLines = Math.max(1, Math.floor(maxHeight / (size * lineHeight)));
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
 * Picks the largest size (88 down to 40) at which the message fits the story,
 * and its lines. If it does not fit even at 40, the last line ends with "…".
 * With an answer below the card, the message gets less height (maxHeight).
 */
export function fitStory(
  text: string,
  measureAt: (size: number) => Measure,
  options: { maxHeight?: number } = {},
): { size: number; lines: string[] } {
  return fitText(text, measureAt, {
    sizes: SIZES,
    maxWidth: STORY_TEXT_WIDTH,
    maxHeight: options.maxHeight ?? STORY_TEXT_HEIGHT,
    lineHeight: STORY_LINE_HEIGHT,
  });
}
