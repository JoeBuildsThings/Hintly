import { describe, expect, it, vi } from "vitest";

import { type AuthRateLimitRpc, isAuthActionAllowed } from "@/features/auth/rate-limit";

const clientKey = "k".repeat(64);

describe("isAuthActionAllowed", () => {
  it("returns the limiter's decision", async () => {
    const allow = vi.fn<AuthRateLimitRpc>(async () => ({ data: true, error: null }));
    expect(await isAuthActionAllowed("sign_in", { clientKey, rpc: allow })).toBe(true);
    expect(allow).toHaveBeenCalledWith({ p_action: "sign_in", p_client_key: clientKey });

    const deny = vi.fn<AuthRateLimitRpc>(async () => ({ data: false, error: null }));
    expect(await isAuthActionAllowed("sign_up", { clientKey, rpc: deny })).toBe(false);
  });

  it("fails closed when the limiter errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = vi.fn<AuthRateLimitRpc>(async () => ({ data: null, error: { code: "x" } }));
    expect(await isAuthActionAllowed("password_reset", { clientKey, rpc: broken })).toBe(false);
    vi.restoreAllMocks();
  });
});
