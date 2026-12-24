import { type Page, expect, test } from "@playwright/test";

import { isolatedContext, signUpAndOnboard, stamp } from "./helpers";

/*
 * Nothing on a page may move because a message, an error or a label appeared.
 * Every control keeps its place, so a tap always lands where it was aimed.
 */

/** Adds up every layout shift, including those right after a tap. */
async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    const store = window as unknown as { shifted: number };
    store.shifted = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        store.shifted += (entry as unknown as { value: number }).value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

const shifted = (page: Page) =>
  page.evaluate(() => (window as unknown as { shifted: number }).shifted);

test("errors appear without moving the form", async ({ browser }) => {
  const context = await isolatedContext(browser);
  const page = await context.newPage();
  await watchShifts(page);

  await page.goto("/signup");
  const create = page.getByRole("button", { name: "Create account" });
  const before = await create.boundingBox();
  await create.click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Hintly is for people 18 and over.")).toBeVisible();
  await expect(create).toBeEnabled();
  expect(await create.boundingBox()).toEqual(before);
  expect(await shifted(page)).toBeLessThan(0.001);
  await context.close();
});

test("the send page keeps its button in place, and drops an error once it is answered", async ({
  browser,
}) => {
  const id = stamp();
  const username = `calm_${id}`;
  const owner = await isolatedContext(browser);
  await signUpAndOnboard(
    await owner.newPage(),
    `calm-${id}@example.test`,
    username,
    "correct horse battery",
  );
  await owner.close();

  const context = await isolatedContext(browser);
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 780 });
  await watchShifts(page);
  await page.goto(`/u/${username}`);
  const send = page.getByRole("button", { name: "Send anonymously" });
  const before = await send.boundingBox();
  // On a phone the main action is in view before anything is typed.
  expect((before?.y ?? Infinity) + (before?.height ?? 0)).toBeLessThanOrEqual(780);

  await send.click();
  const problem = page.getByText("Write a message before sending.");
  await expect(problem).toBeVisible();
  const field = page.getByLabel(`Your message to @${username}`);
  await expect(field).toBeFocused();
  await field.fill("Now there is one.");
  await expect(problem).toHaveCount(0);
  await expect(send).toBeEnabled();
  expect(await send.boundingBox()).toEqual(before);

  await send.click();
  await expect(page.getByRole("heading", { name: `Sent to @${username}` })).toBeFocused();
  expect(await shifted(page)).toBeLessThan(0.001);
  await context.close();
});
