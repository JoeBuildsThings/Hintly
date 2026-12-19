import { describe, expect, it, vi } from "vitest";

import { type SubmitMessageRpc, submitAnonymousMessage } from "@/features/messages/submit";

const keys = {
  clientKey: "k".repeat(64),
  networkKey: "n".repeat(64),
  pairKey: "p".repeat(64),
  networkPairKey: "q".repeat(64),
};
const keysFor = vi.fn<(username: string) => Promise<typeof keys>>(async () => keys);

function rpcReturning(data: string | null, error: { code?: string } | null = null) {
  return vi.fn<SubmitMessageRpc>(async () => ({ data, error }));
}

describe("submitAnonymousMessage", () => {
  it("sends trimmed, normalised input to the database", async () => {
    const rpc = rpcReturning("sent");
    const outcome = await submitAnonymousMessage(
      { username: " Alice ", body: "  hi there  " },
      { keysFor, rpc },
    );
    expect(outcome).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith({
      p_username: "alice",
      p_body: "hi there",
      p_client_key: keys.clientKey,
      p_network_key: keys.networkKey,
      p_pair_key: keys.pairKey,
      p_network_pair_key: keys.networkPairKey,
    });
    // Pair keys are derived for the normalised recipient, after validation.
    expect(keysFor).toHaveBeenLastCalledWith("alice");
  });

  it("does not call the database for invalid input", async () => {
    const rpc = rpcReturning("sent");
    keysFor.mockClear();
    const empty = await submitAnonymousMessage(
      { username: "alice", body: "   " },
      { keysFor, rpc },
    );
    expect(empty).toMatchObject({ ok: false, reason: "invalid", field: "body" });
    const badName = await submitAnonymousMessage(
      { username: "../etc", body: "hello" },
      { keysFor, rpc },
    );
    expect(badName).toMatchObject({ ok: false, reason: "not_found" });
    expect(rpc).not.toHaveBeenCalled();
    expect(keysFor).not.toHaveBeenCalled();
  });

  it.each(["paused", "not_found", "rate_limited", "invalid"] as const)(
    "maps the %s status",
    async (status) => {
      const outcome = await submitAnonymousMessage(
        { username: "alice", body: "hello" },
        { keysFor, rpc: rpcReturning(status) },
      );
      expect(outcome).toMatchObject({ ok: false, reason: status });
    },
  );

  it("fails safely on database errors without logging the message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await submitAnonymousMessage(
      { username: "alice", body: "secret words" },
      { keysFor, rpc: rpcReturning(null, { code: "PGRST301" }) },
    );
    expect(outcome).toMatchObject({ ok: false, reason: "unavailable" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret words");
    log.mockRestore();
  });

  it("treats unexpected statuses as unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await submitAnonymousMessage(
      { username: "alice", body: "hello" },
      { keysFor, rpc: rpcReturning("surprise") },
    );
    expect(outcome).toMatchObject({ ok: false, reason: "unavailable" });
    vi.restoreAllMocks();
  });
});
