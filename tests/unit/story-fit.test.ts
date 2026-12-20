import { describe, expect, it } from "vitest";

import {
  STORY_LINE_HEIGHT,
  STORY_TEXT_HEIGHT,
  STORY_TEXT_WIDTH,
  fitStory,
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

describe("fitStory", () => {
  it("draws short text at the largest size on one line", () => {
    expect(fitStory("Hello", measureAt)).toEqual({ size: 88, lines: ["Hello"] });
  });

  it("shrinks and ends with an ellipsis when even the smallest size overflows", () => {
    const { size, lines } = fitStory("a".repeat(2000), measureAt);
    expect(size).toBe(40);
    expect(lines.at(-1)?.endsWith("…")).toBe(true);
    expect(lines.length).toBe(Math.floor(STORY_TEXT_HEIGHT / (40 * STORY_LINE_HEIGHT)));
    expect(lines.every((line) => measureAt(40)(line) <= STORY_TEXT_WIDTH)).toBe(true);
  });

  it("fits the amber body of the story card", () => {
    expect(STORY_TEXT_WIDTH).toBe(760);
    expect(STORY_TEXT_HEIGHT).toBe(1000);
  });
});
