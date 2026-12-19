import { describe, expect, it, vi } from "vitest";

import {
  type AuthRateLimitRpc,
  type FailedSignInRpc,
  type SuccessfulSignInRpc,
  isAuthActionAllowed,
  recordFailedSignIn,
  recordSuccessfulSignIn,
} from "@/features/auth/rate-limit";

const senderKeys = { clientKey: "k".repeat(64), networkKey: "n".repeat(64) };
const accountKey = "a".repeat(64);
const deviceKey = "d".repeat(64);

describe("isAuthActionAllowed", () => {
  it("passes address, network and account keys and returns the limiter's decision", async () => {
    const allow = vi.fn<AuthRateLimitRpc>(async () => ({ data: true, error: null }));
    expect(await isAuthActionAllowed("sign_in", { senderKeys, accountKey, rpc: allow })).toBe(true);
    expect(allow).toHaveBeenCalledWith({
      p_action: "sign_in",
      p_client_key: senderKeys.clientKey,
      p_network_key: senderKeys.networkKey,
      p_account_key: accountKey,
    });

    const deny = vi.fn<AuthRateLimitRpc>(async () => ({ data: false, error: null }));
    expect(await isAuthActionAllowed("sign_up", { senderKeys, accountKey, rpc: deny })).toBe(false);
  });

  it("passes a known-device key only when one is present", async () => {
    const allow = vi.fn<AuthRateLimitRpc>(async () => ({ data: true, error: null }));
    await isAuthActionAllowed("sign_in", { senderKeys, accountKey, deviceKey, rpc: allow });
    expect(allow).toHaveBeenLastCalledWith(expect.objectContaining({ p_device_key: deviceKey }));
    await isAuthActionAllowed("sign_in", { senderKeys, accountKey, deviceKey: null, rpc: allow });
    expect(allow.mock.lastCall?.[0]).not.toHaveProperty("p_device_key");
  });

  it("fails closed when the limiter errors or answers oddly", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = vi.fn<AuthRateLimitRpc>(async () => ({ data: null, error: { code: "x" } }));
    expect(
      await isAuthActionAllowed("password_reset", { senderKeys, accountKey, rpc: broken }),
    ).toBe(false);
    const odd = vi.fn<AuthRateLimitRpc>(async () => ({ data: null, error: null }));
    expect(await isAuthActionAllowed("sign_in", { senderKeys, accountKey, rpc: odd })).toBe(false);
    vi.restoreAllMocks();
  });
});

describe("recordFailedSignIn", () => {
  it("records against the account key", async () => {
    const rpc = vi.fn<FailedSignInRpc>(async () => ({ error: null }));
    await recordFailedSignIn({ accountKey, rpc });
    expect(rpc).toHaveBeenCalledWith({ p_account_key: accountKey });
    await recordFailedSignIn({ accountKey, deviceKey, rpc });
    expect(rpc).toHaveBeenLastCalledWith({ p_account_key: accountKey, p_device_key: deviceKey });
  });

  it("never throws, so a wrong password is not turned into a server error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = vi.fn<FailedSignInRpc>(async () => ({ error: { code: "57014" } }));
    await expect(recordFailedSignIn({ accountKey, rpc: failing })).resolves.toBeUndefined();
    const throwing = vi.fn<FailedSignInRpc>(async () => {
      throw new Error("network down");
    });
    await expect(recordFailedSignIn({ accountKey, rpc: throwing })).resolves.toBeUndefined();
    expect(JSON.stringify(log.mock.calls)).not.toContain(accountKey);
    vi.restoreAllMocks();
  });
});

describe("recordSuccessfulSignIn", () => {
  it("clears the account's failures and never throws", async () => {
    const rpc = vi.fn<SuccessfulSignInRpc>(async () => ({ error: null }));
    await recordSuccessfulSignIn({ accountKey, rpc });
    expect(rpc).toHaveBeenCalledWith({ p_account_key: accountKey });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const throwing = vi.fn<SuccessfulSignInRpc>(async () => {
      throw new Error("down");
    });
    await expect(recordSuccessfulSignIn({ accountKey, rpc: throwing })).resolves.toBeUndefined();
    vi.restoreAllMocks();
  });
});
