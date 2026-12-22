import { seededRandom } from "../story/grain";

/*
 * The torn bottom edge of a note. Pure and seeded by the message, so each
 * note tears its own way and looks the same on every visit.
 */

/** Deepest a tear may cut into the paper, in px. */
export const TEAR_DEPTH = 14;
const STEPS = 64;

/** A number for an id (FNV-1a). Decoration only: never used for security. */
export function seedFrom(id: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 0x01000193);
  }
  return hash >>> 0;
}

/**
 * The tear, from right to left: how far across (0 to 1), and how far up from
 * the bottom of the sheet, in the unit of `depth`. A slow wander with a
 * little roughness on top; a regular zigzag would read as a receipt.
 */
export function tornEdge(seed: number, depth: number = TEAR_DEPTH): Array<[number, number]> {
  const random = seededRandom(seed);
  let wander = 0;
  const points: Array<[number, number]> = [];
  for (let step = STEPS; step >= 0; step -= 1) {
    wander = (wander + (random() - 0.5) * 0.5) * 0.82;
    const rough = (random() - 0.5) * 0.16;
    points.push([step / STEPS, Math.min(1, Math.max(0, 0.5 + wander + rough)) * depth]);
  }
  return points;
}

/** A clip-path that keeps the sheet and tears its bottom edge. */
export function tornBottom(seed: number, depth: number = TEAR_DEPTH): string {
  const points = tornEdge(seed, depth).map(
    ([x, y]) => `${(x * 100).toFixed(2)}% calc(100% - ${y.toFixed(1)}px)`,
  );
  return `polygon(0 0,100% 0,${points.join(",")})`;
}
