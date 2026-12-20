import { describe, expect, it } from "vitest";

import { loadOgFonts } from "@/lib/og/fonts";

describe("loadOgFonts", () => {
  it("loads Bricolage Grotesque Bold and Medium from the repository", async () => {
    const fonts = await loadOgFonts();
    expect(fonts.map(({ name, weight }) => [name, weight])).toEqual([
      ["Bricolage Grotesque", 700],
      ["Bricolage Grotesque", 500],
    ]);
    for (const font of fonts) {
      // TrueType files start with 0x00010000.
      expect(Buffer.from(font.data as ArrayBuffer).readUInt32BE(0)).toBe(0x00010000);
    }
  });
});
