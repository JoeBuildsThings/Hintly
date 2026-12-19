import { describe, expect, it } from "vitest";

import { encodeInboxCursor, parseInboxCursor } from "@/features/messages/inbox-cursor";

const id = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";
const createdAt = "2026-12-19T10:49:32.123456+00:00";

describe("inbox cursor", () => {
  it("round-trips created_at and id, keeping microseconds", () => {
    const encoded = encodeInboxCursor({ createdAt, id });
    expect(encoded).toBe(`${createdAt}_${id}`);
    expect(parseInboxCursor(encoded)).toEqual({ createdAt, id });
  });

  it("survives URL encoding and decoding", () => {
    const fromUrl = new URL(
      `https://x.test/inbox?before=${encodeURIComponent(encodeInboxCursor({ createdAt, id }))}`,
    ).searchParams.get("before");
    expect(parseInboxCursor(fromUrl)).toEqual({ createdAt, id });
  });

  it.each([
    ["missing", undefined],
    ["an array", [createdAt]],
    ["a timestamp alone (the old format)", createdAt],
    ["an id alone", id],
    ["a bad timestamp", `2026-13-45T99:00:00Z_${id}`],
    ["a timestamp without offset", `2026-12-19T10:49:32_${id}`],
    ["a bad id", `${createdAt}_not-a-uuid`],
    ["extra parts", `${createdAt}_${id}_${id}`],
    ["a filter injection attempt", `${createdAt}),id.gt.(0_${id}`],
    ["quotes", `"${createdAt}"_${id}`],
    ["an overlong value", `${createdAt}_${id}${"0".repeat(100)}`],
  ])("rejects %s", (_label, value) => {
    expect(parseInboxCursor(value)).toBeNull();
  });
});
