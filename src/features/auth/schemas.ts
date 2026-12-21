import { z } from "zod";

/** Matches the Supabase Auth minimum (6), the project owner's choice; see ADR-029. */
export const PASSWORD_MIN_LENGTH = 6;
/** bcrypt, used by Supabase Auth, ignores bytes beyond 72. */
export const PASSWORD_MAX_LENGTH = 72;

export const emailSchema = z
  .string({ error: "Enter your email address." })
  .trim()
  .toLowerCase()
  .max(254, { error: "That email address is too long." })
  .pipe(z.email({ error: "Enter a valid email address." }));

export const newPasswordSchema = z
  .string({ error: "Choose a password." })
  .min(PASSWORD_MIN_LENGTH, { error: `Use at least ${PASSWORD_MIN_LENGTH} characters.` })
  .refine((value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_LENGTH, {
    error: `Use at most ${PASSWORD_MAX_LENGTH} bytes.`,
  });

export const signUpSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  // The checkbox posts "on" when ticked and nothing when not.
  adult: z.literal("on", { error: "Hintly is for people 18 and over." }),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Enter your password." }).max(256),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, { error: "Enter your password." }).max(256),
});

export const passwordResetRequestSchema = z.object({ email: emailSchema });

export const passwordUpdateSchema = z
  .object({ password: newPasswordSchema, confirmPassword: z.string() })
  .refine((value) => value.password === value.confirmPassword, {
    error: "The passwords do not match.",
    path: ["confirmPassword"],
  });
