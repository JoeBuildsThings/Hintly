import { z } from "zod";

import { cleanText, hasVisibleText } from "@/lib/text";

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;
export const DISPLAY_NAME_MAX_LENGTH = 80;

/** Mirrors the `profiles_username_not_reserved` database constraint. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "about",
  "admin",
  "administrator",
  "api",
  "auth",
  "callback",
  "dashboard",
  "help",
  "hintly",
  "inbox",
  "j",
  "login",
  "logout",
  "messages",
  "moderator",
  "new",
  "null",
  "official",
  "onboarding",
  "privacy",
  "root",
  "security",
  "settings",
  "signup",
  "staff",
  "support",
  "system",
  "terms",
  "u",
  "undefined",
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
  // One line, single spaces, no hidden or direction-flipping characters.
  .transform((value) => cleanText(value, { multiline: false }).replace(/\s+/g, " ").trim())
  .refine((value) => Array.from(value).length <= DISPLAY_NAME_MAX_LENGTH, {
    error: `Use at most ${DISPLAY_NAME_MAX_LENGTH} characters.`,
  })
  .transform((value) => (hasVisibleText(value) ? value : null));

export const createProfileSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
});

export const updateDisplayNameSchema = z.object({ displayName: displayNameSchema });
