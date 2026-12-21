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
  await page.getByRole("link", { name: /^Sealed message: / }).click();
  await expect(page.locator("article")).toContainText("What is your favourite song?");

  const plain = await downloadStory(page);

  const answer = `Anything by Asa ${id}`;
  const sent: string[] = [];
  page.on("request", (request) => {
    sent.push(`${request.url()} ${request.postData() ?? ""}`);
  });
  await page.getByLabel("Your answer").fill(answer);
  await expect(page.getByRole("img", { name: "Story preview" })).toBeVisible();

  const answered = await downloadStory(page);
  expect(answered.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect([answered.readUInt32BE(16), answered.readUInt32BE(20)]).toEqual([1080, 1920]);
  expect(answered.equals(plain)).toBe(false);

  expect(sent.some((entry) => entry.includes(id))).toBe(false);
  await owner.close();
});
