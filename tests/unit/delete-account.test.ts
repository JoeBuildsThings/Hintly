import { describe, expect, it, vi } from "vitest";

import {
  type AccountDeletionDeps,
  NOT_DELETED_MESSAGE,
  WRONG_PASSWORD_MESSAGE,
  runAccountDeletion,
} from "@/features/auth/delete-account";
import { RATE_LIMITED_MESSAGE } from "@/features/auth/rate-limit";
import type { AuthResult } from "@/lib/supabase/auth-gateway";

function deps(overrides: Partial<AccountDeletionDeps> = {}) {
  return {
    allowed: vi.fn<AccountDeletionDeps["allowed"]>(async () => true),
    checkPassword: vi.fn<AccountDeletionDeps["checkPassword"]>(async (): Promise<AuthResult> => ({
      ok: true,
    })),
    recordFailure: vi.fn<AccountDeletionDeps["recordFailure"]>(async () => {}),
    deleteUser: vi.fn<AccountDeletionDeps["deleteUser"]>(async () => null),
    log: vi.fn<AccountDeletionDeps["log"]>(),
    ...overrides,
  };
}

describe("runAccountDeletion", () => {
  it("asks for the password without touching the rate limit", async () => {
    const d = deps();
    const outcome = await runAccountDeletion("", d);
    expect(outcome).toEqual({
      ok: false,
      state: { status: "error", fieldErrors: { password: "Enter your password." } },
    });
    expect(d.allowed).not.toHaveBeenCalled();
    expect(d.checkPassword).not.toHaveBeenCalled();
  });

  it("stops before checking the password when rate limited", async () => {
    const d = deps({ allowed: vi.fn(async () => false) });
    const outcome = await runAccountDeletion("pw", d);
    expect(outcome).toEqual({
      ok: false,
      state: { status: "error", message: RATE_LIMITED_MESSAGE },
    });
    expect(d.checkPassword).not.toHaveBeenCalled();
    expect(d.deleteUser).not.toHaveBeenCalled();
  });

  it("counts a wrong password as a failed sign-in and deletes nothing", async () => {
    const d = deps({
      checkPassword: vi.fn(async () => ({ ok: false, code: "invalid_credentials" })),
    });
    const outcome = await runAccountDeletion("wrong", d);
    expect(outcome).toEqual({
      ok: false,
      state: { status: "error", fieldErrors: { password: WRONG_PASSWORD_MESSAGE } },
    });
    expect(d.recordFailure).toHaveBeenCalledOnce();
    expect(d.deleteUser).not.toHaveBeenCalled();
  });

  it("says to wait when Supabase itself rate limits the check", async () => {
    const d = deps({
      checkPassword: vi.fn(async () => ({ ok: false, code: "over_request_rate_limit" })),
    });
    const outcome = await runAccountDeletion("pw", d);
    expect(outcome).toEqual({
      ok: false,
      state: { status: "error", message: RATE_LIMITED_MESSAGE },
    });
    expect(d.recordFailure).not.toHaveBeenCalled();
    expect(d.deleteUser).not.toHaveBeenCalled();
  });

  it("reports any other check failure by code only", async () => {
    const d = deps({
      checkPassword: vi.fn(async () => ({ ok: false, code: "unexpected_failure" })),
    });
    const outcome = await runAccountDeletion("pw", d);
    expect(outcome).toEqual({
      ok: false,
      state: { status: "error", message: NOT_DELETED_MESSAGE },
    });
    expect(d.log).toHaveBeenCalledWith("deleteAccount failed", { code: "unexpected_failure" });
    expect(d.deleteUser).not.toHaveBeenCalled();
  });

  it("keeps the account, and the session, when the delete fails", async () => {
    const d = deps({ deleteUser: vi.fn(async () => ({ code: "unexpected_failure" })) });
    const outcome = await runAccountDeletion("pw", d);
    expect(outcome).toEqual({
      ok: false,
      state: { status: "error", message: NOT_DELETED_MESSAGE },
    });
    expect(d.log).toHaveBeenCalledWith("deleteAccount failed", { code: "unexpected_failure" });
  });

  it("deletes once the password is right", async () => {
    const d = deps();
    expect(await runAccountDeletion("pw", d)).toEqual({ ok: true });
    expect(d.checkPassword).toHaveBeenCalledWith("pw");
    expect(d.deleteUser).toHaveBeenCalledOnce();
    expect(d.recordFailure).not.toHaveBeenCalled();
  });
});
