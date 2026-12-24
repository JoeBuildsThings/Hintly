import { describe, expect, it } from "vitest";

import { NOTE_TEXT_MAX, NOTE_TEXT_MIN, noteType } from "@/features/messages/note/type";

const TEXT_WIDTH = 100;

describe("noteType", () => {
  it("lets a few words fill the note", () => {
    expect(noteType("I miss you.").size).toBe(NOTE_TEXT_MAX);
  });

  it("gets quieter as the message gets longer", () => {
    const sizes = [10, 40, 90, 200, 1000].map(
      (length) => noteType("word ".repeat(length / 5)).size,
    );
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(new Set(sizes).size).toBeGreaterThan(3);
    expect(sizes.at(-1)).toBe(NOTE_TEXT_MIN);
  });

  it("shrinks so a long word fits on one line", () => {
    const word = "Congratulations";
    const { size } = noteType(word);
    expect(size).toBeLessThan(NOTE_TEXT_MAX);
    expect(word.length * 0.54 * size).toBeLessThanOrEqual(TEXT_WIDTH);
  });

  it("does not let a pasted link make the whole message tiny", () => {
    const withLink = noteType(`look https://example.com/${"a".repeat(60)}`).size;
    expect(withLink).toBeGreaterThan(NOTE_TEXT_MIN);
  });

  it("counts line breaks and wide characters", () => {
    expect(noteType("a\nb\nc\nd\ne\nf").size).toBeLessThan(noteType("a b c d e f").size);
    expect(noteType("你好吗我很想你今天怎么样").size).toBeLessThan(noteType("abcd efgh ijk").size);
  });

  it("sets small text with more air between lines", () => {
    expect(noteType("word ".repeat(100)).lineHeight).toBeGreaterThan(noteType("Hi").lineHeight);
  });
});
