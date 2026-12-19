import { describe, expect, it } from "vitest";

import { safeNextPath } from "@/lib/security/safe-redirect";

describe("safeNextPath", () => {
  it("keeps same-origin paths with query and hash", () => {
    expect(safeNextPath("/inbox")).toBe("/inbox");
    expect(safeNextPath("/inbox?before=2026-01-01#top")).toBe("/inbox?before=2026-01-01#top");
  });

  it.each([
    ["absolute URL", "https://evil.example/inbox"],
    ["protocol-relative URL", "//evil.example"],
    ["backslash trick", "/\\evil.example"],
    ["tab-separated slashes", "/\t/evil.example"],
    ["javascript scheme", "javascript:alert(1)"],
    ["relative path", "inbox"],
    ["empty string", ""],
    ["non-string", 42],
    ["overlong", `/${"a".repeat(600)}`],
  ])("falls back for %s", (_label, value) => {
    expect(safeNextPath(value)).toBe("/inbox");
  });

  it("uses a custom fallback", () => {
    expect(safeNextPath(null, "/onboarding")).toBe("/onboarding");
  });
});
