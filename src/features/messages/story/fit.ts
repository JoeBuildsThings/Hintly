/*
 * Setting text in a box: wrapping, evening out the lines, and finding the
 * largest size that fits. Pure: the caller measures, so it can be tested
 * without a canvas.
 */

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

/** Lines no wider than maxWidth, and whether a word had to be broken. */
function wrap(
  text: string,
  maxWidth: number,
  measure: Measure,
): { lines: string[]; broke: boolean } {
  const lines: string[] = [];
  let broke = false;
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
        broke = true;
        const pieces = breakWord(word, maxWidth, measure);
        line = pieces.pop() ?? "";
        lines.push(...pieces);
      }
    }
    lines.push(line);
  }
  return { lines, broke };
}

/** Wraps text to lines no wider than maxWidth, keeping its own line breaks. */
export function wrapText(text: string, maxWidth: number, measure: Measure): string[] {
  return wrap(text, maxWidth, measure).lines;
}

/**
 * The same number of lines, evened out, so a card never strands one short
 * word. A short last line reads naturally, so it counts for less.
 */
export function balanceText(text: string, maxWidth: number, measure: Measure): string[] {
  const full = wrap(text, maxWidth, measure);
  if (full.lines.length < 2 || full.broke) return full.lines;
  let best = full.lines;
  let bestScore = Infinity;
  for (let share = 1; share >= 0.55; share -= 0.04) {
    const { lines, broke } = wrap(text, maxWidth * share, measure);
    if (broke || lines.length > full.lines.length) break;
    const widths = lines.map(measure);
    const widest = Math.max(...widths);
    const score = widths.reduce(
      (sum, width, index) => sum + (widest - width) ** 2 * (index === widths.length - 1 ? 0.15 : 1),
      0,
    );
    if (score < bestScore) {
      best = lines;
      bestScore = score;
    }
  }
  return best;
}

/** Ends a line with an ellipsis, trimming characters until it fits. */
function withEllipsis(line: string, maxWidth: number, measure: Measure): string {
  const kept = characters(line.trimEnd());
  while (kept.length && measure(`${kept.join("")}…`) > maxWidth) {
    kept.pop();
  }
  return `${kept.join("")}…`;
}

export type Fitted = {
  size: number;
  /** Distance between baselines, in px. */
  leading: number;
  lines: string[];
  height: number;
};

export type FitOptions = {
  /** Font sizes to try, largest first. */
  sizes: number[];
  maxWidth: number;
  maxHeight: number;
};

/** Tight when large, airy when small. */
export function leadingFor(size: number): number {
  if (size >= 90) return 1.06;
  return size >= 56 ? 1.14 : 1.28;
}

/** A size may drop this far to avoid a stranded word, and no further. */
const LOWEST_FOR_LOOKS = 0.72;
/** A line shorter than this share of the box, mid text, looks like a mistake. */
const SHORT_LINE = 0.55;

/**
 * The largest size at which the text fits the box, a little smaller where
 * that avoids one short word alone on a line, with its lines evened out. If
 * it does not fit even at the smallest size, the last line ends with "…".
 */
export function fitText(
  text: string,
  measureAt: (size: number) => Measure,
  { sizes, maxWidth, maxHeight }: FitOptions,
): Fitted {
  const smallest = sizes.at(-1) ?? 1;
  let chosen: number | null = null;
  for (const size of sizes) {
    if (chosen !== null && size < chosen * LOWEST_FOR_LOOKS) break;
    const measure = measureAt(size);
    const maxLines = Math.floor(maxHeight / (size * leadingFor(size)));
    // One measurement rules out most sizes for a long message.
    if (measure(text) * 0.9 > maxWidth * maxLines) continue;
    const { lines, broke } = wrap(text, maxWidth, measure);
    if (broke || lines.length > maxLines) continue;
    chosen ??= size;
    const strands = lines.slice(0, -1).some((line) => measure(line) < maxWidth * SHORT_LINE);
    if (!strands) {
      chosen = size;
      break;
    }
  }

  const size = chosen ?? smallest;
  const measure = measureAt(size);
  const leading = size * leadingFor(size);
  let lines = balanceText(text, maxWidth, measure);
  const maxLines = Math.max(1, Math.floor(maxHeight / leading));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = withEllipsis(lines[maxLines - 1] ?? "", maxWidth, measure);
  }
  return { size, leading, lines, height: lines.length * leading };
}

/** Sizes from the largest down to the smallest that still reads in a story. */
export function sizesFrom(largest: number, smallest = 38, step = 4): number[] {
  return Array.from(
    { length: Math.floor((largest - smallest) / step) + 1 },
    (_, index) => largest - index * step,
  );
}
