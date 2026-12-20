import { describe, expect, it } from "vitest";

import { EXAMPLE_USERNAME } from "@/features/profiles/example";
import { usernameSchema } from "@/features/profiles/schemas";

describe("EXAMPLE_USERNAME", () => {
  it("can never be registered, so the home page never shows a real person's link", () => {
    expect(usernameSchema.safeParse(EXAMPLE_USERNAME).success).toBe(false);
  });
});
