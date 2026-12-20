import { describe, expect, it, vi } from "vitest";

import { monogram } from "@/features/profiles/monogram";

describe("monogram", () => {
  it.each([
    ["Joe", "joe", "J"],
    [null, "ada_l", "A"],
    ["émile", "x", "É"],
    ["👋 Sam", "sam", "👋"],
    ["  ", "kim", "K"],
  ])("(%j, %j) gives %j", (displayName, username, expected) => {
    expect(monogram(displayName, username)).toBe(expected);
  });
});

describe("monogram without Intl.Segmenter", () => {
  it("falls back to the first code point", async () => {
    const original = Intl.Segmenter;
    // Older browsers (Firefox before 125) have no Segmenter.
    Reflect.deleteProperty(Intl, "Segmenter");
    try {
      vi.resetModules();
      const fresh = await import("@/features/profiles/monogram");
      expect(fresh.monogram("👋 Sam", "sam")).toBe("👋");
      expect(fresh.monogram(null, "ada")).toBe("A");
    } finally {
      Object.defineProperty(Intl, "Segmenter", {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });

  it("keeps one letter when uppercasing would make two", () => {
    expect(monogram("ßeta", "x")).toHaveLength(1);
  });
});
