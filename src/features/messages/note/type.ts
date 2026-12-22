/*
 * Type for a note: the largest size at which the message fills the paper.
 * Estimated from average letter widths rather than measured, so it runs on
 * the server and the text never changes size after the page appears. Sizes
 * are in cqi (hundredths of the note's width), so a note looks the same at
 * any width.
 */

export const NOTE_TEXT_MAX = 25;
export const NOTE_TEXT_MIN = 4.8;

/** Width of the text column, once the note's padding is taken off. */
const TEXT_WIDTH = 86;
/** Height the message may fill before the note grows taller than it is meant to. */
const TEXT_HEIGHT = 66;
/** Words longer than this (a pasted link) break rather than shrink the note. */
const LONGEST_WORD = 14;
const STEP = 0.4;

/** Letters that take a full square: CJK, kana, hangul and emoji. */
const WIDE =
  /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]|\p{Extended_Pictographic}/u;

function widthOf(character: string): number {
  if (WIDE.test(character)) return 1.05;
  return /\p{Lu}/u.test(character) ? 0.66 : 0.54;
}

/** Word widths in em. A wide character can end a line, so each is a word. */
function words(paragraph: string): number[] {
  const widths: number[] = [];
  let current = 0;
  for (const character of paragraph) {
    if (character === " " || WIDE.test(character)) {
      if (current) widths.push(current);
      current = 0;
      if (character !== " ") widths.push(widthOf(character));
    } else {
      current += widthOf(character);
    }
  }
  if (current) widths.push(current);
  return widths;
}

/** Line height for a size in cqi: tight when large, airy when small. */
export function lineHeightFor(size: number): number {
  if (size >= 13) return 1.04;
  if (size >= 9) return 1.12;
  return size >= 6.5 ? 1.26 : 1.42;
}

function countLines(paragraphs: number[][], perLine: number): number {
  let lines = 0;
  for (const paragraph of paragraphs) {
    lines += 1;
    let used = 0;
    for (const word of paragraph) {
      const needed = used ? used + 0.27 + word : word;
      if (needed <= perLine) {
        used = needed;
      } else {
        lines += used ? Math.ceil(word / perLine) : Math.ceil(word / perLine) - 1;
        used = word % perLine;
      }
    }
  }
  return lines;
}

export function noteType(body: string): { size: number; lineHeight: number } {
  const paragraphs = body.split("\n").map(words);
  const longest = Math.min(Math.max(0, ...paragraphs.flat()), LONGEST_WORD * 0.6);
  for (let size = NOTE_TEXT_MAX; size > NOTE_TEXT_MIN; size -= STEP) {
    const lineHeight = lineHeightFor(size);
    const fitsWidth = longest * size <= TEXT_WIDTH;
    if (fitsWidth && countLines(paragraphs, TEXT_WIDTH / size) * size * lineHeight <= TEXT_HEIGHT) {
      return { size: Math.round(size * 10) / 10, lineHeight };
    }
  }
  return { size: NOTE_TEXT_MIN, lineHeight: lineHeightFor(NOTE_TEXT_MIN) };
}
