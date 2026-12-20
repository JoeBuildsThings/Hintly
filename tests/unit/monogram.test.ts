import { describe, expect, it } from "vitest";

import { monogram } from "@/features/profiles/monogram";

describe("monogram", () => {
  it.each([
    ["Joe", "joe", "J"],
    [null, "ada_l", "A"],
    ["émile", "x", "É"],
    ["👋 Sam", "sam", "👋"],
    ["  ", "kim", "K"],
  ])("(%j, %j) gives %j", (displayName, username, expected) => {
    expect(monogram(displayName, username)).toBe(expected);
  });
});
