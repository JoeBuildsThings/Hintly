import { describe, expect, it } from "vitest";

import {
  ANSWER_HEIGHT,
  ANSWER_LINE_HEIGHT,
  ANSWER_MAX_LENGTH,
  ANSWER_WIDTH,
  SLIP_OVERLAP,
  SLIP_PAD_Y,
  STORY_TEXT_HEIGHT_WITH_ANSWER,
  answerText,
  fitAnswer,
  placeStory,
} from "@/features/messages/story/answer";
import { fitStory, noteHeight, storyLineHeight } from "@/features/messages/story/fit";

const measureAt = (size: number) => (text: string) => Array.from(text).length * size * 0.5;

describe("answerText", () => {
  it("treats blank input as no answer", () => {
    expect(answerText("")).toBeNull();
    expect(answerText("  \n ")).toBeNull();
  });

  it("trims, and keeps the owner's own line breaks", () => {
    expect(answerText("  yes\nalways  ")).toBe("yes\nalways");
  });

  it("caps the answer at its maximum length, counting emoji as one", () => {
    expect(answerText("😀".repeat(ANSWER_MAX_LENGTH + 20))).toBe("😀".repeat(ANSWER_MAX_LENGTH));
  });
});

describe("fitAnswer", () => {
  it("draws a short answer large on one line", () => {
    expect(fitAnswer("Thank you", measureAt)).toEqual({ size: 56, lines: ["Thank you"] });
  });

  it("keeps a long answer inside its block", () => {
    const { size, lines } = fitAnswer("word ".repeat(200).trim(), measureAt);
    expect(size).toBe(40);
    expect(lines.length * size * ANSWER_LINE_HEIGHT).toBeLessThanOrEqual(ANSWER_HEIGHT);
    expect(lines.every((line) => measureAt(size)(line) <= ANSWER_WIDTH)).toBe(true);
    expect(lines.at(-1)?.endsWith("…")).toBe(true);
  });
});

describe("message room with an answer", () => {
  it("gives the message less height so both fit", () => {
    const { size, lines } = fitStory("a".repeat(2000), measureAt, {
      maxHeight: STORY_TEXT_HEIGHT_WITH_ANSWER,
    });
    expect(lines.length * size * storyLineHeight(size)).toBeLessThanOrEqual(
      STORY_TEXT_HEIGHT_WITH_ANSWER,
    );
  });
});

describe("placeStory", () => {
  it("centres the note alone", () => {
    expect(placeStory(1000, 0)).toEqual({ noteTop: 460, slipTop: null });
  });

  it("lays the slip over the note's edge and centres the two as one block", () => {
    const { noteTop, slipTop } = placeStory(1100, 300);
    expect(slipTop).toBe(noteTop + 1100 - SLIP_OVERLAP);
    const below = 1920 - ((slipTop ?? 0) + 300);
    expect(Math.abs(noteTop - below)).toBeLessThanOrEqual(1);
  });

  it("never runs past the image, even at the largest note and answer", () => {
    const slip = ANSWER_HEIGHT + SLIP_PAD_Y * 2;
    const { noteTop, slipTop } = placeStory(noteHeight(STORY_TEXT_HEIGHT_WITH_ANSWER), slip);
    expect(noteTop).toBeGreaterThanOrEqual(100);
    expect((slipTop ?? 0) + slip).toBeLessThanOrEqual(1820);
  });
});
