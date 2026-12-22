import { seededRandom } from "../story/grain";

/*
 * The inked-out sender. The bar is one marker stroke scrubbed back and
 * forth, so it can be drawn on screen the way a hand would draw it. It always
 * has the same size: nothing about it comes from the sender, because Hintly
 * has nothing to cover. It must never be made to lift, thin or tease a name.
 */
export const INK_BAR = { width: 136, height: 30, stroke: 6.5 } as const;

/** Strokes across the bar, there and back counted separately. */
const PASSES = 9;
/** How far each stroke climbs to the right, as a right hand's do. */
const SLANT = 5;

export function inkPath(seed: number): string {
  const random = seededRandom(seed);
  const { width, height, stroke } = INK_BAR;
  const pen = stroke / 2 + 0.5;
  const clampY = (y: number) => Math.min(height - pen, Math.max(pen, y));
  const at = (x: number, y: number) => `${x.toFixed(1)} ${clampY(y).toFixed(1)}`;
  const top = pen + SLANT;
  const gap = (height - pen - top) / (PASSES - 1);

  let x = pen + random() * 5;
  let y = top;
  let path = `M${at(x, y)}`;
  for (let pass = 1; pass <= PASSES; pass += 1) {
    const rightward = pass % 2 === 1;
    const endX = rightward ? width - pen - random() * 13 : pen + random() * 10;
    const endY = top + gap * (pass - 1) + (random() - 0.5) * 2 - (rightward ? SLANT : 0);
    // Each stroke bows a little: a wrist turns, it does not rule lines.
    path += `Q${at((x + endX) / 2, (y + endY) / 2 + (random() - 0.5) * 4)} ${at(endX, endY)}`;
    x = endX;
    y = endY;
  }
  return path;
}
