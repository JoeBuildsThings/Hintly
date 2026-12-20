import { describe, expect, it } from "vitest";

import { parseInboxFilter } from "@/features/messages/inbox-filter";

describe("parseInboxFilter", () => {
  it("accepts unread", () => {
    expect(parseInboxFilter("unread")).toBe("unread");
  });

  it.each([["all"], [undefined], [""], ["UNREAD"], [["unread", "x"]], [42]])(
    "treats %j as all",
    (value) => {
      expect(parseInboxFilter(value)).toBe("all");
    },
  );
});
