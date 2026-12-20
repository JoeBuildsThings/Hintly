import { describe, expect, it } from "vitest";

import { parseAppHost } from "@/lib/env/client";

describe("parseAppHost", () => {
  it("returns the host of a valid app URL", () => {
    expect(parseAppHost("https://hintlyanonymous.vercel.app")).toBe("hintlyanonymous.vercel.app");
    expect(parseAppHost("http://localhost:3000")).toBe("localhost:3000");
  });

  it("returns null when the URL is missing or invalid, so a page can still build", () => {
    expect(parseAppHost(undefined)).toBeNull();
    expect(parseAppHost("")).toBeNull();
    expect(parseAppHost("not a url")).toBeNull();
  });
});
