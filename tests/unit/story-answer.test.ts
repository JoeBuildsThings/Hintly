import { describe, expect, it } from "vitest";

import {
  ANSWER_HEIGHT,
  ANSWER_LINE_HEIGHT,
  ANSWER_MAX_LENGTH,
  ANSWER_WIDTH,
  STORY_GAP,
  STORY_TEXT_HEIGHT_WITH_ANSWER,
  answerText,
  fitAnswer,
  placeStory,
} from "@/features/messages/story/answer";
import { STORY_LINE_HEIGHT, fitStory } from "@/features/messages/story/fit";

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
    expect(fitAnswer("Thank you", measureAt)).toEqual({ size: 72, lines: ["Thank you"] });
  });

  it("keeps a long answer inside its block", () => {
    const { size, lines } = fitAnswer("word ".repeat(200).trim(), measureAt);
    expect(size).toBe(36);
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
    expect(lines.length * size * STORY_LINE_HEIGHT).toBeLessThanOrEqual(
      STORY_TEXT_HEIGHT_WITH_ANSWER,
    );
  });
});

describe("placeStory", () => {
  it("centres the card alone", () => {
    expect(placeStory(1000, 0)).toEqual({ cardTop: 460, answerTop: null });
  });

  it("centres the card and the answer below it as one block", () => {
    const { cardTop, answerTop } = placeStory(1000, 300);
    expect(answerTop).toBe(cardTop + 1000 + STORY_GAP);
    expect(cardTop).toBe(Math.round((1920 - (1000 + STORY_GAP + 300)) / 2));
  });

  it("never runs past the image, even at the largest card and answer", () => {
    const tallestCard = 200 + 80 + STORY_TEXT_HEIGHT_WITH_ANSWER + 70 + 34 + 56 + 60;
    const { cardTop, answerTop } = placeStory(tallestCard, ANSWER_HEIGHT);
    expect(cardTop).toBeGreaterThanOrEqual(0);
    expect((answerTop ?? 0) + ANSWER_HEIGHT).toBeLessThanOrEqual(1920);
  });
});
