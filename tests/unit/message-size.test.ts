import { describe, expect, it } from "vitest";

import { messageSize, sealedHint } from "@/features/messages/message-size";

describe("messageSize", () => {
  it("sets short messages large", () => {
    expect(messageSize("You carry the group chat.")).toBe("xl");
    expect(messageSize("a".repeat(60))).toBe("xl");
  });

  it("steps down as messages grow", () => {
    expect(messageSize("a".repeat(61))).toBe("lg");
    expect(messageSize("a".repeat(160))).toBe("lg");
    expect(messageSize("a".repeat(161))).toBe("md");
    expect(messageSize("a".repeat(420))).toBe("md");
    expect(messageSize("a".repeat(421))).toBe("sm");
  });

  it("counts an emoji as one character", () => {
    expect(messageSize("\u{1F600}".repeat(60))).toBe("xl");
  });
});

describe("sealedHint", () => {
  it("names a sealed note by its length only", () => {
    expect(sealedHint[messageSize("Hi")]).toBe("A few words");
    expect(sealedHint[messageSize("a".repeat(100))]).toBe("A few lines");
    expect(sealedHint[messageSize("a".repeat(300))]).toBe("A paragraph");
    expect(sealedHint[messageSize("a".repeat(900))]).toBe("A long one");
  });
});
