import { describe, expect, it } from "vitest";

import { newPasswordSchema, passwordUpdateSchema, signUpSchema } from "@/features/auth/schemas";
import { countCharacters, messageBodySchema } from "@/features/messages/schemas";
import { createProfileSchema, usernameSchema } from "@/features/profiles/schemas";

describe("usernameSchema", () => {
  it("normalises case and whitespace", () => {
    expect(usernameSchema.parse("  Joe_Builds  ")).toBe("joe_builds");
  });

  it.each(["ab", "a".repeat(25), "has-dash", "has space", "émile", "admin", "SUPPORT"])(
    "rejects %s",
    (value) => {
      expect(usernameSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe("createProfileSchema", () => {
  it("turns an empty display name into null", () => {
    expect(createProfileSchema.parse({ username: "joe", displayName: "   " })).toEqual({
      username: "joe",
      displayName: null,
    });
  });

  it("limits display names to 80 characters", () => {
    expect(
      createProfileSchema.safeParse({ username: "joe", displayName: "x".repeat(81) }).success,
    ).toBe(false);
  });
});

describe("messageBodySchema", () => {
  it("trims and accepts up to 2000 code points", () => {
    expect(messageBodySchema.parse("  hello  ")).toBe("hello");
    expect(messageBodySchema.safeParse("😀".repeat(2000)).success).toBe(true);
    expect(messageBodySchema.safeParse("a".repeat(2001)).success).toBe(false);
  });

  it("rejects empty and whitespace-only messages", () => {
    expect(messageBodySchema.safeParse("").success).toBe(false);
    expect(messageBodySchema.safeParse(" \n\t ").success).toBe(false);
  });

  it("counts emoji as single characters like PostgreSQL", () => {
    expect(countCharacters("😀a")).toBe(2);
  });
});

describe("auth schemas", () => {
  it("normalises email and requires 6+ character passwords", () => {
    expect(
      signUpSchema.parse({ email: " Joe@Example.COM ", password: "long enough pw", adult: "on" })
        .email,
    ).toBe("joe@example.com");
    expect(newPasswordSchema.safeParse("short").success).toBe(false);
    expect(newPasswordSchema.safeParse("sixsix").success).toBe(true);
  });

  it("accepts sign-up only when the 18+ box is ticked", () => {
    expect(
      signUpSchema.safeParse({ email: "a@b.co", password: "secret1", adult: "on" }).success,
    ).toBe(true);
    for (const adult of [undefined, "", "off", "yes"]) {
      const result = signUpSchema.safeParse({ email: "a@b.co", password: "secret1", adult });
      expect(result.success, String(adult)).toBe(false);
      const issue = result.error?.issues.find((i) => i.path[0] === "adult");
      expect(issue?.message).toBe("Hintly is for people 18 and over.");
    }
  });

  it("rejects passwords over 72 bytes", () => {
    expect(newPasswordSchema.safeParse("é".repeat(37)).success).toBe(false);
    expect(newPasswordSchema.safeParse("a".repeat(72)).success).toBe(true);
  });

  it("requires matching confirmation", () => {
    const result = passwordUpdateSchema.safeParse({
      password: "long enough pw",
      confirmPassword: "different pw!!",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });
});
