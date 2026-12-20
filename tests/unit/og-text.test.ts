import { describe, expect, it } from "vitest";

import { headlineSize, previewDisplayName } from "@/lib/og/text";
import { config } from "@/proxy";

describe("previewDisplayName", () => {
  it("keeps names the bundled font can draw", () => {
    expect(previewDisplayName("Ada Lovelace")).toBe("Ada Lovelace");
    expect(previewDisplayName("Zoë Ñúñez")).toBe("Zoë Ñúñez");
  });

  it.each([["👋 Sam"], ["Иван"], ["Łukasz"], ["李雷"], [null], ["   "]])(
    "drops %j rather than fetch glyphs from a third party",
    (name) => {
      expect(previewDisplayName(name)).toBeNull();
    },
  );
});

describe("headlineSize", () => {
  it("uses the full size for short names", () => {
    expect(headlineSize("joe")).toBe(84);
  });

  it("fits the widest 24-character name inside the card", () => {
    const size = headlineSize("w".repeat(24));
    // "@" plus 24 glyphs, each at most 0.9em wide in Bricolage Bold, within 1032px.
    expect(size * 25 * 0.9).toBeLessThanOrEqual(1032);
  });
});

describe("proxy matcher", () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  it("runs on pages", () => {
    expect(matcher.test("/inbox")).toBe(true);
    expect(matcher.test("/u/joe")).toBe(true);
  });

  it("skips preview images, so they never carry a session cookie", () => {
    expect(matcher.test("/opengraph-image")).toBe(false);
    expect(matcher.test("/u/joe/opengraph-image")).toBe(false);
  });
});
