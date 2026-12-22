import { expect, test } from "@playwright/test";

import { isolatedContext, signUpAndOnboard, stamp } from "./helpers";

test("messages loaded ahead are gone once the owner signs out", async ({ browser }) => {
  const id = stamp();
  const username = `gone${id.slice(-6)}`;
  const body = `Only for you ${id}`;

  const owner = await isolatedContext(browser);
  const page = await owner.newPage();
  await signUpAndOnboard(page, `gone-${id}@example.test`, username, "correct horse battery");

  const sender = await (await isolatedContext(browser)).newPage();
  await sender.goto(`/u/${username}`);
  await sender.getByLabel(/Your message to/).fill(body);
  await sender.getByRole("button", { name: "Send anonymously" }).click();
  await expect(sender.getByText(/^Sent to @/)).toBeVisible();

  await page.goto("/inbox");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(body)).toBeVisible();

  const signOut = page.getByRole("button", { name: "Sign out" });
  if (!(await signOut.isVisible())) await page.getByText("Menu").click();
  await signOut.click();
  await expect(page).not.toHaveURL(/\/inbox/);

  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText(body)).toHaveCount(0);
});
