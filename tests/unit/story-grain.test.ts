import { describe, expect, it } from "vitest";

import { GRAIN_TILE, grainPixels, seededRandom } from "@/features/messages/story/grain";

describe("seededRandom", () => {
  it("repeats the same sequence for the same seed", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("stays within [0, 1)", () => {
    const random = seededRandom(1);
    for (let index = 0; index < 10_000; index += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("grainPixels", () => {
  it("fills a square tile of RGBA pixels", () => {
    expect(grainPixels()).toHaveLength(GRAIN_TILE * GRAIN_TILE * 4);
    expect(grainPixels(8)).toHaveLength(8 * 8 * 4);
  });

  it("is the same paper every time", () => {
    expect(grainPixels(32)).toEqual(grainPixels(32));
  });

  it("draws only black specks, mostly clear", () => {
    const pixels = grainPixels();
    let clear = 0;
    let total = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      expect(pixels[index]).toBe(0);
      expect(pixels[index + 1]).toBe(0);
      expect(pixels[index + 2]).toBe(0);
      if (pixels[index + 3] === 0) clear += 1;
      total += pixels[index + 3]!;
    }
    const count = pixels.length / 4;
    // gain 1.5, offset -0.6: 40% of pixels clear, mean alpha about 0.27.
    expect(clear / count).toBeGreaterThan(0.35);
    expect(clear / count).toBeLessThan(0.45);
    expect(total / count / 255).toBeGreaterThan(0.22);
    expect(total / count / 255).toBeLessThan(0.32);
  });
});
