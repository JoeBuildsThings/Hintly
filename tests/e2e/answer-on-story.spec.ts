import { readFileSync } from "node:fs";

import { type Page, expect, test } from "@playwright/test";

import { isolatedContext, signUpAndOnboard, stamp } from "./helpers";

async function downloadStory(page: Page): Promise<Buffer> {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Share to story" }).click();
  return readFileSync((await (await download).path()) ?? "");
}

test("the owner's answer is drawn on the story and never leaves the device", async ({
  browser,
}) => {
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
  await expect(sender.getByText(/^Sent to @/)).toBeVisible();
  await visitor.close();

  await page.goto("/inbox");
  await page.getByRole("link", { name: /^New message: / }).click();
  await expect(page.locator("article")).toContainText("What is your favourite song?");

  const plain = await downloadStory(page);
  // The story is drawn on the paper the owner picked.
  await page.getByRole("radio", { name: "White" }).check({ force: true });
  expect((await downloadStory(page)).equals(plain)).toBe(false);
  await page.getByRole("radio", { name: "Amber" }).check({ force: true });
  expect((await downloadStory(page)).equals(plain)).toBe(true);

  const answer = `Anything by Asa ${id}`;
  const sent: string[] = [];
  page.on("request", (request) => {
    sent.push(`${request.url()} ${request.postData() ?? ""}`);
  });
  const note = page.locator("article");
  await page.getByRole("button", { name: "Add your answer" }).click();
  const slip = note.getByRole("textbox", { name: "Your answer" });
  await expect(slip).toBeFocused();

  // An empty slip can be taken away, and goes by itself when left empty.
  await page.getByRole("button", { name: "Remove answer" }).click();
  await expect(slip).toHaveCount(0);
  await page.getByRole("button", { name: "Add your answer" }).click();
  await slip.blur();
  await expect(slip).toHaveCount(0);

  await page.getByRole("button", { name: "Add your answer" }).click();
  await slip.fill(answer);
  await expect(page.getByText("Never saved, never sent.")).toBeVisible();

  // Full screen is the note and the answer, with nothing else around them.
  await page.getByRole("radio", { name: "Black" }).check({ force: true });
  await page.getByRole("button", { name: "Full screen" }).click();
  const alone = page.getByRole("dialog", { name: "Full screen note" });
  await expect(alone).toContainText("What is your favourite song?");
  await expect(alone).toContainText(answer);
  await expect(alone).toContainText(`/u/${username}`);
  await expect(alone.locator("[data-paper=black]")).toBeVisible();
  const box = await alone.boundingBox();
  expect(box).toEqual({ x: 0, y: 0, ...page.viewportSize() });
  await expect(alone.getByRole("button", { name: "Close" })).toHaveCSS("opacity", "0");
  await page.keyboard.press("Escape");
  await expect(alone).toHaveCount(0);
  await page.getByRole("button", { name: "Full screen" }).click();
  await alone.getByText("What is your favourite song?").click();
  await expect(alone).toHaveCount(0);

  const answered = await downloadStory(page);
  expect(answered.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect([answered.readUInt32BE(16), answered.readUInt32BE(20)]).toEqual([1080, 1920]);
  expect(answered.equals(plain)).toBe(false);

  expect(sent.some((entry) => entry.includes(id))).toBe(false);
  await owner.close();
});
