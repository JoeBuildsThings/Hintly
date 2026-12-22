import { describe, expect, it } from "vitest";

import {
  STORY_TEXT_HEIGHT,
  STORY_TEXT_WIDTH,
  fitStory,
  noteHeight,
  storyLineHeight,
  wrapText,
} from "@/features/messages/story/fit";
import { noteType } from "@/features/messages/note/type";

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
  it("draws a short message as large as the note on screen does", () => {
    const { size, lines } = fitStory("Hello", measureAt);
    expect(size).toBe(Math.round(noteType("Hello").size * 9));
    expect(lines).toEqual(["Hello"]);
  });

  it("shrinks and ends with an ellipsis when even the smallest size overflows", () => {
    const { size, lines } = fitStory("a".repeat(2000), measureAt);
    expect(size).toBe(40);
    expect(lines.at(-1)?.endsWith("…")).toBe(true);
    expect(lines.length).toBe(Math.floor(STORY_TEXT_HEIGHT / (40 * storyLineHeight(40))));
    expect(lines.every((line) => measureAt(40)(line) <= STORY_TEXT_WIDTH)).toBe(true);
  });
});

describe("noteHeight", () => {
  it("keeps the note's shape for a few words and grows for many", () => {
    expect(noteHeight(100)).toBe(noteHeight(200));
    expect(noteHeight(STORY_TEXT_HEIGHT)).toBeGreaterThan(noteHeight(200));
  });

  it("leaves room above and below for a story's own controls", () => {
    expect(noteHeight(STORY_TEXT_HEIGHT)).toBeLessThanOrEqual(1920 - 2 * 200);
  });
});
