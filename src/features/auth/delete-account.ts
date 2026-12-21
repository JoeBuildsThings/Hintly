import type { FormState } from "@/lib/forms";
import { fieldErrorsFrom } from "@/lib/forms";
import type { AuthResult } from "@/lib/supabase/auth-gateway";

import { RATE_LIMITED_MESSAGE } from "./rate-limit";
import { deleteAccountSchema } from "./schemas";

export const NOT_DELETED_MESSAGE = "Your account wasn't deleted. Try again.";
export const WRONG_PASSWORD_MESSAGE = "That password isn't right.";

/** Everything the deletion touches, passed in so the order can be tested. */
export type AccountDeletionDeps = {
  /** The sign-in rate limit for this account and device. */
  allowed: () => Promise<boolean>;
  checkPassword: (password: string) => Promise<AuthResult>;
  /** Counts a wrong password exactly like a failed sign-in. */
  recordFailure: () => Promise<void>;
  /** Deletes the Auth user; returns the error, or null. */
  deleteUser: () => Promise<{ code: string } | null>;
  log: (event: string, details: { code: string }) => void;
};

export type AccountDeletionOutcome = { ok: true } | { ok: false; state: FormState };

/**
 * Validate, rate limit, re-check the password, then delete. Each step stops
 * the next: an empty password never reaches the limiter, and nothing is
 * deleted unless Supabase accepted the password. On failure the caller keeps
 * the person signed in.
 */
export async function runAccountDeletion(
  password: string,
  deps: AccountDeletionDeps,
): Promise<AccountDeletionOutcome> {
  const parsed = deleteAccountSchema.safeParse({ password });
  if (!parsed.success) {
    return { ok: false, state: { status: "error", fieldErrors: fieldErrorsFrom(parsed.error) } };
  }
  if (!(await deps.allowed())) {
    return { ok: false, state: { status: "error", message: RATE_LIMITED_MESSAGE } };
  }

  const check = await deps.checkPassword(parsed.data.password);
  if (!check.ok) {
    if (check.code === "invalid_credentials") {
      await deps.recordFailure();
      return {
        ok: false,
        state: { status: "error", fieldErrors: { password: WRONG_PASSWORD_MESSAGE } },
      };
    }
    if (check.code === "over_request_rate_limit") {
      return { ok: false, state: { status: "error", message: RATE_LIMITED_MESSAGE } };
    }
    deps.log("deleteAccount failed", { code: check.code });
    return { ok: false, state: { status: "error", message: NOT_DELETED_MESSAGE } };
  }

  const error = await deps.deleteUser();
  if (error) {
    deps.log("deleteAccount failed", { code: error.code });
    return { ok: false, state: { status: "error", message: NOT_DELETED_MESSAGE } };
  }
  return { ok: true };
}
