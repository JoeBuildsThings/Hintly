import { describe, expect, it } from "vitest";

import manifest from "@/app/manifest";
import geometry from "@/components/brand/logo-geometry.json";

describe("web app manifest", () => {
  const m = manifest();

  it("names the app and uses the page background colour", () => {
    expect(m.name).toBe("Hintly");
    expect(m.short_name).toBe("Hintly");
    expect(m.display).toBe("standalone");
    expect(m.background_color).toBe("#121110");
    expect(m.theme_color).toBe("#121110");
  });

  it("lists standard and maskable icons at 192 and 512 pixels", () => {
    const icons = (m.icons ?? []).map((icon) => `${icon.purpose}:${icon.sizes}`);
    expect(icons).toEqual(
      expect.arrayContaining([
        "any:192x192",
        "any:512x512",
        "maskable:192x192",
        "maskable:512x512",
      ]),
    );
    for (const icon of m.icons ?? []) {
      expect(icon.src).toMatch(/^\/icons\/[a-z0-9-]+\.png$/);
    }
  });

  it("starts and stays on this origin", () => {
    expect(m.start_url).toMatch(/^\//);
    expect(m.scope).toBe("/");
  });
});

describe("logo geometry", () => {
  it("keeps the brand colours", () => {
    expect(geometry.colors).toEqual({
      cream: "#EFEBE4",
      amber: "#F1B241",
      ink: "#121210",
      night: "#0A0A0A",
    });
  });

  it("fits the symbol and wordmark inside the lockup", () => {
    const right = geometry.wordmark.x + 631.9;
    expect(right).toBeLessThanOrEqual(geometry.lockup.width);
    expect(geometry.symbol.height).toBeLessThanOrEqual(geometry.lockup.height);
  });
});
