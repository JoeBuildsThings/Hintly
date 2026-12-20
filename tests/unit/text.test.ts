import { describe, expect, it } from "vitest";

import { messageBodySchema } from "@/features/messages/schemas";
import { displayNameSchema } from "@/features/profiles/schemas";
import { cleanText, hasVisibleText } from "@/lib/text";

describe("cleanText", () => {
  it("removes bidirectional override and isolate controls", () => {
    expect(cleanText("abc\u202Edef\u2066x\u2069", { multiline: true })).toBe("abcdefx");
  });

  it("removes control characters but keeps line breaks and tabs in multiline text", () => {
    expect(cleanText("a\u0000b\u0007c\n\td\u009B", { multiline: true })).toBe("abc\n\td");
    expect(cleanText("a\r\nb\rc", { multiline: true })).toBe("a\nb\nc");
  });

  it("turns line breaks into spaces in single-line text", () => {
    expect(cleanText("a\nb\tc", { multiline: false })).toBe("a b c");
  });

  it("normalises to NFC", () => {
    expect(cleanText("e\u0301", { multiline: true })).toBe("\u00e9");
  });

  it("keeps emoji sequences intact", () => {
    const family = "\u{1F469}\u200D\u{1F469}\u200D\u{1F467}";
    expect(cleanText(family, { multiline: true })).toBe(family);
    expect(hasVisibleText(family)).toBe(true);
  });
});

describe("hasVisibleText", () => {
  it("is false for whitespace and zero-width characters only", () => {
    expect(hasVisibleText(" \n\u200B\u200C\uFEFF\u3164 ")).toBe(false);
    expect(hasVisibleText("\u200Bhi")).toBe(true);
  });
});

describe("messageBodySchema", () => {
  it("rejects a message made only of invisible characters", () => {
    expect(messageBodySchema.safeParse("\u200B\u200B \u2066\u2069").success).toBe(false);
  });

  it("strips spoofing characters from a real message", () => {
    expect(messageBodySchema.parse("  hello \u202Edlrow  ")).toBe("hello dlrow");
  });
});

describe("displayNameSchema", () => {
  it("collapses whitespace and stores invisible-only names as no name", () => {
    expect(displayNameSchema.parse("  Joe \n  Smith ")).toBe("Joe Smith");
    expect(displayNameSchema.parse("\u200B \u3164")).toBeNull();
    expect(displayNameSchema.parse("")).toBeNull();
  });
});
