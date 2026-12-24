import { readFileSync } from "node:fs";

import { type Page, expect, test } from "@playwright/test";

import { isolatedContext, signUpAndOnboard, stamp } from "./helpers";

async function saveStory(page: Page): Promise<Buffer> {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^(Save image|Saved)$/ }).click();
  return readFileSync((await (await download).path()) ?? "");
}

test("the owner's reply is drawn on the story and never leaves the device", async ({ browser }) => {
  const id = stamp();
  const username = `ans_${id}`;
  const owner = await isolatedContext(browser);
  const page = await owner.newPage();
  await signUpAndOnboard(page, `ans-${id}@example.test`, username, "correct horse battery");

  const visitor = await isolatedContext(browser);
  const sender = await visitor.newPage();
  await sender.goto(`/u/${username}`);
  await sender.getByLabel(`Your message to @${username}`).fill("What is your favourite song?");
  await sender.getByRole("button", { name: "Send anonymously" }).click();
  await expect(sender.getByRole("heading", { name: /^Sent to @/ })).toBeVisible();
  await visitor.close();

  await page.goto("/inbox");
  await page.getByRole("link", { name: /^New message: / }).click();
  await expect(page.locator("article")).toContainText("What is your favourite song?");

  await page.getByRole("button", { name: "Reply and share" }).click();
  const composer = page.getByRole("dialog", { name: "Reply and share" });
  const card = composer.getByRole("img", { name: /^Story card\. What is your favourite song\?/ });
  await expect(card).toBeVisible();

  // The image is the card the owner picked, and the same one every time.
  const midnight = await saveStory(page);
  await composer.getByRole("radio", { name: "Morning" }).check({ force: true });
  expect((await saveStory(page)).equals(midnight)).toBe(false);
  await composer.getByRole("radio", { name: "Midnight" }).check({ force: true });
  expect((await saveStory(page)).equals(midnight)).toBe(true);

  const reply = `Anything by Asa ${id}`;
  const sent: string[] = [];
  page.on("request", (request) => {
    sent.push(`${request.url()} ${request.postData() ?? ""}`);
  });
  await composer.getByRole("textbox", { name: "Your reply" }).fill(reply);
  await expect(card).toHaveAccessibleName(new RegExp(`Your reply: ${reply}$`));

  // The preview is only a preview: it changes nothing about the image.
  const replied = await saveStory(page);
  expect(replied.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect([replied.readUInt32BE(16), replied.readUInt32BE(20)]).toEqual([1080, 1920]);
  expect(replied.equals(midnight)).toBe(false);
  await composer.getByRole("radio", { name: "WhatsApp" }).check({ force: true });
  expect((await saveStory(page)).equals(replied)).toBe(true);

  // Escape closes it and puts the keyboard back where it was.
  await page.keyboard.press("Escape");
  await expect(composer).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reply and share" })).toBeFocused();

  expect(sent.some((entry) => entry.includes(id))).toBe(false);
  await owner.close();
});
