import { describe, expect, it } from "vitest";

import { INK_BAR, inkPath } from "@/features/messages/note/ink";
import { seedFrom, tornBottom, tornEdge } from "@/features/messages/note/torn";

/** The y offsets, in px from the bottom edge, in the order they are drawn. */
function offsets(clip: string): number[] {
  return Array.from(clip.matchAll(/calc\(100% - ([\d.]+)px\)/g), (match) => Number(match[1]));
}

describe("seedFrom", () => {
  it("gives the same message the same paper, and others their own", () => {
    expect(seedFrom("a1")).toBe(seedFrom("a1"));
    expect(seedFrom("a1")).not.toBe(seedFrom("a2"));
  });
});

describe("tornBottom", () => {
  it("is the same tear every time for a seed", () => {
    expect(tornBottom(5)).toBe(tornBottom(5));
    expect(tornBottom(5)).not.toBe(tornBottom(6));
  });

  it("tears the full width, and only the last few pixels", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const clip = tornBottom(seed, 14);
      expect(clip.startsWith("polygon(0 0,100% 0,100.00% ")).toBe(true);
      expect(clip).toContain(",0.00% calc(");
      for (const y of offsets(clip)) {
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(14);
      }
    }
  });
});

describe("tornEdge", () => {
  it("scales the same tear up for the story image", () => {
    const small = tornEdge(9, 14);
    const large = tornEdge(9, 28);
    expect(large.map(([x]) => x)).toEqual(small.map(([x]) => x));
    small.forEach(([, y], index) => expect(large[index]?.[1]).toBeCloseTo(y * 2, 5));
  });
});

describe("inkPath", () => {
  it("is one stroke that stays inside its box", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const path = inkPath(seed);
      expect(path.match(/M/g)).toHaveLength(1);
      const numbers = Array.from(path.matchAll(/-?[\d.]+/g), Number);
      numbers.forEach((value, index) => {
        const limit = index % 2 === 0 ? INK_BAR.width : INK_BAR.height;
        const pen = INK_BAR.stroke / 2;
        expect(value).toBeGreaterThanOrEqual(pen);
        expect(value).toBeLessThanOrEqual(limit - pen);
      });
    }
  });
});
