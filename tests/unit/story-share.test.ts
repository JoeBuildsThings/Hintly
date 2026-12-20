import { describe, expect, it } from "vitest";

import { afterShareError, chooseStoryAction } from "@/features/messages/story/share";

describe("chooseStoryAction", () => {
  it("uses the share sheet on touch screens that can share files", () => {
    expect(chooseStoryAction({ canShareFiles: true, touchScreen: true })).toBe("share");
  });

  it("downloads on desktops even when they can share files", () => {
    expect(chooseStoryAction({ canShareFiles: true, touchScreen: false })).toBe("download");
  });

  it("downloads when files cannot be shared", () => {
    expect(chooseStoryAction({ canShareFiles: false, touchScreen: true })).toBe("download");
    expect(chooseStoryAction({ canShareFiles: false, touchScreen: false })).toBe("download");
  });
});

describe("afterShareError", () => {
  it("stays quiet when the share sheet is closed", () => {
    expect(afterShareError("AbortError")).toBe("ignore");
  });

  it("stays quiet when a share sheet is already open", () => {
    expect(afterShareError("InvalidStateError")).toBe("ignore");
  });

  it("asks for another tap when the tap went stale", () => {
    expect(afterShareError("NotAllowedError")).toBe("retry");
  });

  it("downloads for anything else", () => {
    expect(afterShareError("DataError")).toBe("download");
    expect(afterShareError(undefined)).toBe("download");
  });
});
