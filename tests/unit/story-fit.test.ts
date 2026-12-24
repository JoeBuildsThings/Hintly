import { describe, expect, it } from "vitest";

import {
  balanceText,
  fitText,
  leadingFor,
  sizesFrom,
  wrapText,
} from "@/features/messages/story/fit";

/** Fake measurer: every character is half the font size wide. */
const measureAt = (size: number) => (text: string) => Array.from(text).length * size * 0.5;

describe("wrapText", () => {
  it("keeps explicit line breaks", () => {
    expect(wrapText("one\ntwo", 1000, measureAt(10))).toEqual(["one", "two"]);
  });

  it("breaks a word wider than the line by character", () => {
    const lines = wrapText("a".repeat(30), 50, measureAt(10));
    expect(lines.every((line) => measureAt(10)(line) <= 50)).toBe(true);
    expect(lines.join("")).toBe("a".repeat(30));
  });

  it("never splits an emoji when breaking a long word", () => {
    const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
    const lines = wrapText(`a${family.repeat(12)}`, 50, measureAt(10));
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every((line) => line.replace(/^a/, "").split(family).join("") === "")).toBe(true);
  });

  it("wraps on spaces", () => {
    expect(wrapText("aa bb cc", 25, measureAt(10))).toEqual(["aa bb", "cc"]);
  });
});

describe("balanceText", () => {
  it("evens out lines without adding one or losing a word", () => {
    const text = "aaaa aaaa aaaa aaaa aa";
    const measure = measureAt(10);
    const plain = wrapText(text, 100, measure);
    const even = balanceText(text, 100, measure);
    expect(plain).toEqual(["aaaa aaaa aaaa aaaa", "aa"]);
    expect(even).toHaveLength(plain.length);
    expect(even).not.toEqual(plain);
    expect(even.join(" ")).toBe(text);
  });

  it("leaves one line, and a broken word, alone", () => {
    expect(balanceText("one line", 1000, measureAt(10))).toEqual(["one line"]);
    const long = "a".repeat(30);
    expect(balanceText(long, 50, measureAt(10))).toEqual(wrapText(long, 50, measureAt(10)));
  });
});

describe("fitText", () => {
  const box = { sizes: sizesFrom(130), maxWidth: 750, maxHeight: 800 };

  it("sets a few words at the largest size", () => {
    const { size, lines } = fitText("Hello", measureAt, box);
    expect(size).toBe(130);
    expect(lines).toEqual(["Hello"]);
  });

  it("goes smaller for more words, and always stays inside the box", () => {
    let previous = Infinity;
    for (const count of [2, 10, 30, 80]) {
      const { size, lines, height } = fitText("word ".repeat(count).trim(), measureAt, box);
      expect(size).toBeLessThanOrEqual(previous);
      expect(height).toBeLessThanOrEqual(box.maxHeight);
      expect(lines.every((line) => measureAt(size)(line) <= box.maxWidth)).toBe(true);
      expect(lines.join(" ")).toBe("word ".repeat(count).trim());
      previous = size;
    }
  });

  it("drops a size rather than strand a short word mid text", () => {
    // At 130 "I" would sit alone above a word that needs the whole line.
    const { size, lines } = fitText("I absolutely agree", measureAt, box);
    expect(size).toBeLessThan(130);
    const widths = lines.slice(0, -1).map(measureAt(size));
    expect(widths.every((width) => width >= box.maxWidth * 0.5)).toBe(true);
  });

  it("ends with an ellipsis when even the smallest size overflows", () => {
    for (const text of ["a".repeat(2000), "word ".repeat(400).trim()]) {
      const { size, lines, height } = fitText(text, measureAt, box);
      expect(size).toBe(box.sizes.at(-1));
      expect(lines.at(-1)?.endsWith("…")).toBe(true);
      expect(height).toBeLessThanOrEqual(box.maxHeight);
      expect(lines.length).toBe(Math.floor(box.maxHeight / (size * leadingFor(size))));
      expect(lines.every((line) => measureAt(size)(line) <= box.maxWidth)).toBe(true);
    }
  });
});
