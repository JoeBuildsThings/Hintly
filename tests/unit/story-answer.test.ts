import { describe, expect, it } from "vitest";

import { ANSWER_MAX_LENGTH, answerText } from "@/features/messages/story/answer";

describe("answerText", () => {
  it("treats blank input as no reply", () => {
    expect(answerText("")).toBeNull();
    expect(answerText("  \n ")).toBeNull();
  });

  it("trims, and keeps the owner's own line breaks", () => {
    expect(answerText("  yes\nalways  ")).toBe("yes\nalways");
  });

  it("caps the reply at its maximum length, counting emoji as one", () => {
    expect(answerText("😀".repeat(ANSWER_MAX_LENGTH + 20))).toBe("😀".repeat(ANSWER_MAX_LENGTH));
  });
});
