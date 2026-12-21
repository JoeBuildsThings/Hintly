import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { signUpAndOnboard } from "./helpers";

test("recipient receives, reads and deletes an anonymous message, and can pause", async ({
  page,
  browser,
}) => {
  const stamp = Date.now().toString(36);
  const email = `e2e-${stamp}@example.test`;
  const username = `e2e_${stamp}`;
  const password = "correct horse battery";

  // Protected pages require sign-in.
  await page.goto("/inbox");
  await expect(page).toHaveURL(/\/login\?next=%2Finbox$/);

  await signUpAndOnboard(page, email, username, password);
  await expect(page.getByRole("heading", { name: "No messages yet" })).toBeVisible();
  // A brand-new inbox's Unread tab must not claim messages were opened.
  await page.goto("/inbox?show=unread");
  await expect(page.getByText("Nothing new right now.")).toBeVisible();

  // A visitor with no account sends a message, including markup.
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(`/u/${username}`);
  await expect(visitor.getByRole("heading", { name: `@${username}` })).toBeVisible();
  // Openers fill an empty box, step aside while typing, and return when cleared.
  const box = visitor.getByLabel(`Your message to @${username}`);
  const openers = visitor.getByRole("group", { name: "Message openers" });
  await expect(openers.getByRole("button")).toHaveCount(4);
  await openers.getByRole("button", { name: "First impression:" }).click();
  await expect(box).toHaveValue("First impression: ");
  await expect(box).toBeFocused();
  await expect(openers).toHaveCount(0);
  await box.fill("");
  await expect(openers).toBeVisible();
  // The writing area does not jump when the openers step aside.
  const before = await box.boundingBox();
  await box.pressSequentially("h");
  await expect(openers).toHaveCount(0);
  expect((await box.boundingBox())?.y).toBe(before?.y);
  await box.fill("");

  const body = `<img src=x onerror=alert(1)> Thanks for the talk ${stamp}`;
  await visitor.getByLabel(`Your message to @${username}`).fill(body);
  await visitor.getByRole("button", { name: "Send anonymously" }).click();
  await expect(visitor.getByText(/^Sent to @/)).toBeVisible();

  // The visitor cannot open the inbox.
  await visitor.goto("/inbox");
  await expect(visitor).toHaveURL(/\/login/);

  // The recipient sees it as unread, opens it as plain text, and it becomes read.
  await page.goto("/inbox");
  const messages = page.getByRole("list", { name: "Messages" });
  await expect(messages.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Inbox.*1 unread/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();
  // Unread, it arrives sealed: its length shows, its words are not on the page.
  const sealed = messages.getByRole("link", { name: /^Sealed message: / });
  await expect(sealed).toBeVisible();
  await expect(sealed).toContainText("A few words");
  const words = `Thanks for the talk ${stamp}`;
  expect(await page.content()).not.toContain(words);
  // Nor in the page data the browser receives on client navigation.
  const flight = await page.request.get("/inbox", { headers: { RSC: "1" } });
  const payload = await flight.text();
  expect(payload).toContain("A few words");
  expect(payload).not.toContain(words);

  // The Unread tab lists it too, and is marked as the current view.
  const filters = page.getByRole("navigation", { name: "Filter messages" });
  await filters.getByRole("link", { name: "Unread" }).click();
  await expect(page).toHaveURL(/\/inbox\?show=unread$/);
  await expect(filters.getByRole("link", { name: "Unread" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(filters.getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current");
  await expect(messages.getByRole("listitem")).toHaveCount(1);
  await messages.getByRole("link").click();
  await expect(page.locator("article")).toContainText(body);
  await expect(page.locator("article img")).toHaveCount(0);

  // The card carries the owner's link, so a screenshot shares it too.
  await expect(page.locator("article")).toContainText(`/u/${username}`);
  // Story export: desktop Chromium has no file sharing, so it downloads.
  await expect(page.getByText("This posts their words publicly.")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Share to story" }).click();
  const story = await download;
  expect(story.suggestedFilename()).toBe("hintly-message.png");
  const png = readFileSync((await story.path()) ?? "");
  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
  await expect(page.getByRole("link", { name: /unread/ })).toHaveCount(0, { timeout: 10_000 });

  // Once read, it leaves the Unread tab.
  await page.goto("/inbox?show=unread");
  await expect(page.getByRole("heading", { name: "All caught up" })).toBeVisible();
  await expect(messages).toHaveCount(0);
  await page.getByRole("link", { name: "Show all" }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(messages.getByRole("listitem")).toHaveCount(1);
  // Opened, it is no longer sealed: the list shows its words.
  await expect(messages.getByRole("link", { name: /^Message: / })).toContainText(body);

  // Signed-in pages keep a way to the privacy page.
  for (const path of ["/inbox", "/settings"]) {
    await page.goto(path);
    await expect(page.getByRole("link", { name: "How anonymity works" })).toHaveAttribute(
      "href",
      "/privacy",
    );
  }

  // Pausing is enforced: the public page refuses new messages.
  await page.goto("/settings");
  await page.getByRole("button", { name: "Pause new messages" }).click();
  await expect(page.getByRole("button", { name: "Resume messages" })).toBeVisible();
  await visitor.goto(`/u/${username}`);
  await expect(visitor.getByText("This inbox is paused.")).toBeVisible();
  await expect(visitor.getByRole("button", { name: "Send anonymously" })).toHaveCount(0);
  await page.getByRole("button", { name: "Resume messages" }).click();
  await expect(page.getByRole("button", { name: "Pause new messages" })).toBeVisible();

  // Deleting removes the message for good.
  await page.goto("/inbox");
  await messages.getByRole("link").click();
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/);
  const messageUrl = page.url();
  await page.getByRole("button", { name: "Delete message" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL(/\/inbox\?deleted=1$/);
  await expect(page.getByRole("heading", { name: "No messages yet" })).toBeVisible();
  // A deleted message is a real 404 inside the signed-in app.
  const deleted = await page.goto(messageUrl);
  expect(deleted?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "This message isn\u2019t in your inbox" }),
  ).toBeVisible();
  await expect(page.getByText(body)).toHaveCount(0);

  await visitorContext.close();
});

test("another recipient cannot open someone else's message", async ({ page, browser }) => {
  const stamp = Date.now().toString(36);
  const owner = { email: `owner-${stamp}@example.test`, username: `own_${stamp}` };
  const other = { email: `other-${stamp}@example.test`, username: `oth_${stamp}` };
  const password = "correct horse battery";

  await signUpAndOnboard(page, owner.email, owner.username, password);

  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(`/u/${owner.username}`);
  await visitor.getByLabel(`Your message to @${owner.username}`).fill("for the owner only");
  await visitor.getByRole("button", { name: "Send anonymously" }).click();
  await expect(visitor.getByText(/^Sent to @/)).toBeVisible();
  await visitorContext.close();

  await page.goto("/inbox");
  await page.getByRole("list", { name: "Messages" }).getByRole("link").click();
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/);
  const messageUrl = page.url();

  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  await signUpAndOnboard(otherPage, other.email, other.username, password);
  const response = await otherPage.goto(messageUrl);
  expect(response?.status()).toBe(404);
  await expect(
    otherPage.getByRole("heading", { name: "This message isn\u2019t in your inbox" }),
  ).toBeVisible();
  await expect(otherPage.getByText("for the owner only")).toHaveCount(0);
  await otherContext.close();
});
