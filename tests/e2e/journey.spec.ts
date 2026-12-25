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
  await expect(page.getByRole("heading", { name: "No unread messages" })).toBeVisible();

  // A visitor with no account sends a message, including markup.
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(`/u/${username}`);
  await expect(visitor.getByText(`@${username}`, { exact: true })).toBeVisible();
  const body = `<img src=x onerror=alert(1)> Thanks for the talk ${stamp}`;
  await visitor.getByLabel(`Your message to @${username}`).fill(body);
  await visitor.getByRole("button", { name: "Send anonymously" }).click();
  await expect(visitor.getByRole("heading", { name: /^Sent to @/ })).toBeVisible();

  // The visitor cannot open the inbox.
  await visitor.goto("/inbox");
  await expect(visitor).toHaveURL(/\/login/);

  // The recipient sees it as unread, opens it as plain text, and it becomes read.
  await page.goto("/inbox");
  const messages = page.getByRole("list", { name: "Messages" });
  await expect(messages.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Inbox.*1 unread/ })).toBeVisible();
  // A new message shows its words at once: nothing to open first.
  const unread = messages.getByRole("link", { name: /^New message: / });
  await expect(unread).toContainText(body);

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

  // The note carries the owner's link, so a screenshot shares it too.
  await expect(page.locator("article")).toContainText(`/u/${username}`);
  // Story export: desktop Chromium has no file sharing, so it saves the image.
  await page.getByRole("button", { name: "Reply and share" }).click();
  const composer = page.getByRole("dialog", { name: "Reply and share" });
  const download = page.waitForEvent("download");
  await composer.getByRole("button", { name: "Save image" }).click();
  const story = await download;
  expect(story.suggestedFilename()).toBe("hintly-message.png");
  const png = readFileSync((await story.path()) ?? "");
  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
  await composer.getByRole("button", { name: "Close" }).click();
  await expect(composer).toHaveCount(0);
  await expect(page.getByRole("link", { name: /unread/ })).toHaveCount(0, { timeout: 10_000 });

  // Once read, it leaves the Unread tab.
  await page.goto("/inbox?show=unread");
  await expect(page.getByRole("heading", { name: "No unread messages" })).toBeVisible();
  await expect(messages).toHaveCount(0);
  await page.getByRole("link", { name: "All", exact: true }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(messages.getByRole("listitem")).toHaveCount(1);
  // Read, it is no longer marked as new.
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
  const accepting = page.getByRole("switch", { name: "Take new messages" });
  await expect(accepting).toBeChecked();
  await accepting.click();
  await expect(accepting).not.toBeChecked();
  await expect(accepting).toBeEnabled();
  await visitor.goto(`/u/${username}`);
  await expect(visitor.getByText("This inbox is paused.")).toBeVisible();
  await expect(visitor.getByRole("button", { name: "Send anonymously" })).toHaveCount(0);
  // A paused inbox says so, with the way out of it beside it.
  await page.goto("/inbox");
  await expect(page.getByText("Your inbox is paused")).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByText("Your inbox is paused")).toHaveCount(0);
  await page.goto("/settings");
  await expect(accepting).toBeChecked();

  // Deleting removes the message for good.
  await page.goto("/inbox");
  await messages.getByRole("link").click();
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/);
  const messageUrl = page.url();
  // Deleting asks once more in the same place, and can be called off.
  await page.getByRole("button", { name: "Delete message" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(page.getByRole("button", { name: "Reply and share" })).toBeVisible();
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
  await expect(visitor.getByRole("heading", { name: /^Sent to @/ })).toBeVisible();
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
