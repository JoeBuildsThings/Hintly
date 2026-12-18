import { z } from "zod";

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const DISPLAY_NAME_MAX_LENGTH = 50;

/** Mirrors the `profiles_username_not_reserved` database constraint. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "admin",
  "administrator",
  "api",
  "auth",
  "help",
  "hintly",
  "inbox",
  "login",
  "moderator",
  "official",
  "root",
  "security",
  "settings",
  "signup",
  "staff",
  "support",
  "system",
]);

export const usernameSchema = z
  .string({ error: "Choose a username." })
  .trim()
  .toLowerCase()
  .min(USERNAME_MIN_LENGTH, { error: `Use at least ${USERNAME_MIN_LENGTH} characters.` })
  .max(USERNAME_MAX_LENGTH, { error: `Use at most ${USERNAME_MAX_LENGTH} characters.` })
  .regex(/^[a-z0-9_]+$/, { error: "Use only letters, numbers and underscores." })
  .refine((value) => !RESERVED_USERNAMES.has(value), { error: "That username is reserved." });

export const displayNameSchema = z
  .string()
  .trim()
  .max(DISPLAY_NAME_MAX_LENGTH, {
    error: `Use at most ${DISPLAY_NAME_MAX_LENGTH} characters.`,
  })
  .transform((value) => (value === "" ? null : value));

export const createProfileSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
});

export const updateDisplayNameSchema = z.object({ displayName: displayNameSchema });
