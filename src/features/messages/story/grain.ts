/**
 * Paper grain for the story image, like the grain on the page (see
 * --grain-note in globals.css). Pure and seeded, so every story gets the same
 * paper and the pattern can be tested without a canvas.
 */

export const GRAIN_TILE = 192;

/** A small, fast, seeded generator (mulberry32). Returns values in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * RGBA pixels for a square tile of specks, black or (on dark paper) white.
 * Each pixel's alpha is `gain * r + offset`, clamped, where r is a random
 * value: most pixels stay clear and a few carry a fleck, which reads as paper
 * rather than static.
 */
export function grainPixels(
  size: number = GRAIN_TILE,
  seed = 7,
  gain = 1.5,
  offset = -0.9,
  light = false,
): Uint8ClampedArray {
  const random = seededRandom(seed);
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let index = 0; index < size * size; index += 1) {
    const alpha = Math.min(1, Math.max(0, gain * random() + offset));
    if (light) pixels.fill(255, index * 4, index * 4 + 3);
    pixels[index * 4 + 3] = Math.round(alpha * 255);
  }
  return pixels;
}

const tiles = new Map<boolean, HTMLCanvasElement>();

/** The grain tile as a canvas, or null where 2D canvas is unavailable. */
export function grainTile(light = false): HTMLCanvasElement | null {
  const made = tiles.get(light);
  if (made) return made;
  const canvas = document.createElement("canvas");
  canvas.width = GRAIN_TILE;
  canvas.height = GRAIN_TILE;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const image = context.createImageData(GRAIN_TILE, GRAIN_TILE);
  image.data.set(grainPixels(GRAIN_TILE, 7, 1.5, -0.9, light));
  context.putImageData(image, 0, 0);
  tiles.set(light, canvas);
  return canvas;
}
