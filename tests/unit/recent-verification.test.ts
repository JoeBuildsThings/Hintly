import { describe, expect, it } from "vitest";

import {
  PASSWORD_CHANGE_WINDOW_SECONDS,
  canSetPasswordWithoutCurrent,
  lastEmailLinkAt,
} from "@/features/auth/recent-verification";

const NOW = 1_800_000_000;

describe("lastEmailLinkAt", () => {
  it("returns the latest one-time-link timestamp and ignores other methods", () => {
    expect(
      lastEmailLinkAt([
        { method: "password", timestamp: NOW },
        { method: "otp", timestamp: NOW - 500 },
        { method: "otp", timestamp: NOW - 100 },
      ]),
    ).toBe(NOW - 100);
    expect(lastEmailLinkAt([{ method: "password", timestamp: NOW }])).toBeNull();
  });

  it("tolerates missing or malformed claims", () => {
    for (const value of [undefined, null, "otp", {}, [null], [{ method: "otp", timestamp: "x" }]]) {
      expect(lastEmailLinkAt(value)).toBeNull();
    }
  });
});

describe("canSetPasswordWithoutCurrent", () => {
  it("allows a session that followed a recovery link within 15 minutes", () => {
    expect(canSetPasswordWithoutCurrent([{ method: "otp", timestamp: NOW - 60 }], NOW)).toBe(true);
    expect(
      canSetPasswordWithoutCurrent(
        [{ method: "otp", timestamp: NOW - PASSWORD_CHANGE_WINDOW_SECONDS }],
        NOW,
      ),
    ).toBe(true);
  });

  it("refuses password-only sessions and stale links", () => {
    expect(canSetPasswordWithoutCurrent([{ method: "password", timestamp: NOW }], NOW)).toBe(false);
    expect(
      canSetPasswordWithoutCurrent(
        [{ method: "otp", timestamp: NOW - PASSWORD_CHANGE_WINDOW_SECONDS - 1 }],
        NOW,
      ),
    ).toBe(false);
  });

  it("refuses timestamps far in the future", () => {
    expect(canSetPasswordWithoutCurrent([{ method: "otp", timestamp: NOW + 3600 }], NOW)).toBe(
      false,
    );
  });
});
