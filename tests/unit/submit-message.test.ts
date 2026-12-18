import { describe, expect, it, vi } from "vitest";

import { type SubmitMessageRpc, submitAnonymousMessage } from "@/features/messages/submit";

const clientKey = "k".repeat(64);

function rpcReturning(data: string | null, error: { code?: string } | null = null) {
  return vi.fn<SubmitMessageRpc>(async () => ({ data, error }));
}

describe("submitAnonymousMessage", () => {
  it("sends trimmed, normalised input to the database", async () => {
    const rpc = rpcReturning("sent");
    const outcome = await submitAnonymousMessage(
      { username: " Alice ", body: "  hi there  " },
      { clientKey, rpc },
    );
    expect(outcome).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith({
      p_username: "alice",
      p_body: "hi there",
      p_client_key: clientKey,
    });
  });

  it("does not call the database for invalid input", async () => {
    const rpc = rpcReturning("sent");
    const empty = await submitAnonymousMessage(
      { username: "alice", body: "   " },
      { clientKey, rpc },
    );
    expect(empty).toMatchObject({ ok: false, reason: "invalid", field: "body" });
    const badName = await submitAnonymousMessage(
      { username: "../etc", body: "hello" },
      { clientKey, rpc },
    );
    expect(badName).toMatchObject({ ok: false, reason: "not_found" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(["paused", "not_found", "rate_limited", "invalid"] as const)(
    "maps the %s status",
    async (status) => {
      const outcome = await submitAnonymousMessage(
        { username: "alice", body: "hello" },
        { clientKey, rpc: rpcReturning(status) },
      );
      expect(outcome).toMatchObject({ ok: false, reason: status });
    },
  );

  it("fails safely on database errors without logging the message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await submitAnonymousMessage(
      { username: "alice", body: "secret words" },
      { clientKey, rpc: rpcReturning(null, { code: "PGRST301" }) },
    );
    expect(outcome).toMatchObject({ ok: false, reason: "unavailable" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret words");
    log.mockRestore();
  });

  it("treats unexpected statuses as unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await submitAnonymousMessage(
      { username: "alice", body: "hello" },
      { clientKey, rpc: rpcReturning("surprise") },
    );
    expect(outcome).toMatchObject({ ok: false, reason: "unavailable" });
    vi.restoreAllMocks();
  });
});
