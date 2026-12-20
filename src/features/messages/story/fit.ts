/** Width of the text block on the 1080px story (1080 less 100 on each side). */
export const STORY_TEXT_WIDTH = 880;
/** Height the message may fill on the 1920px story. */
export const STORY_TEXT_HEIGHT = 1100;
export const STORY_LINE_HEIGHT = 1.18;

const SIZES = Array.from({ length: (96 - 44) / 4 + 1 }, (_, index) => 96 - index * 4);

type Measure = (text: string) => number;

/** Splits a word wider than the line into pieces that fit, by character. */
function breakWord(word: string, maxWidth: number, measure: Measure): string[] {
  const pieces: string[] = [];
  let piece = "";
  for (const character of Array.from(word)) {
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
  const characters = Array.from(line.trimEnd());
  while (characters.length && measure(`${characters.join("")}…`) > maxWidth) {
    characters.pop();
  }
  return `${characters.join("")}…`;
}

/**
 * Picks the largest size (96 down to 44) at which the message fits the story,
 * and its lines. If it does not fit even at 44, the last line ends with "…".
 */
export function fitStory(
  text: string,
  measureAt: (size: number) => Measure,
): { size: number; lines: string[] } {
  for (const size of SIZES) {
    const measure = measureAt(size);
    const maxLines = Math.floor(STORY_TEXT_HEIGHT / (size * STORY_LINE_HEIGHT));
    const lines = wrapText(text, STORY_TEXT_WIDTH, measure);
    if (lines.length <= maxLines) return { size, lines };
    if (size === SIZES.at(-1)) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = withEllipsis(kept[maxLines - 1] ?? "", STORY_TEXT_WIDTH, measure);
      return { size, lines: kept };
    }
  }
  return { size: 44, lines: [] };
}
