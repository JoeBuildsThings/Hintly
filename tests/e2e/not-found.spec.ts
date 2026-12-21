import { expect, test } from "@playwright/test";

import { isolatedContext, signUpAndOnboard } from "./helpers";

test("unknown pages and profiles return a real 404 with a way back", async ({ page }) => {
  const unknown = await page.goto("/this-page-does-not-exist");
  expect(unknown?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page doesn\u2019t exist" })).toBeVisible();
  await expect(page).toHaveTitle("Page not found | Hintly");
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);

  // Malformed, reserved and unknown usernames read the same.
  for (const path of ["/u/no_such_user_404", "/u/bad%20name", "/u/admin"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(
      page.getByRole("heading", { name: "This link doesn\u2019t lead to anyone" }),
    ).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Create your own link" })).toHaveAttribute(
    "href",
    "/signup",
  );
});

test("invalid inbox routes ask signed-out visitors to sign in instead of a 404", async ({
  page,
}) => {
  await page.goto("/inbox/not-a-message");
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("a signed-in recipient sees an inbox 404 for a missing message", async ({ browser }) => {
  const stamp = Date.now().toString(36);
  const context = await isolatedContext(browser);
  const page = await context.newPage();
  await signUpAndOnboard(page, `nf-${stamp}@example.test`, `nf_${stamp}`, "correct horse battery");

  for (const path of ["/inbox/not-a-message", "/inbox/00000000-0000-4000-8000-000000000000"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(
      page.getByRole("heading", { name: "This message isn\u2019t in your inbox" }),
    ).toBeVisible();
  }
  await page.getByRole("link", { name: "Back to inbox" }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await context.close();
});
