import { expect, test } from "@playwright/test";

import {
  emailLinkFor,
  isolatedContext,
  openEmailLink,
  signUp,
  signUpAndOnboard,
  stamp,
} from "./helpers";

const PASSWORD = "correct horse battery";

test("an owner deletes their account with their password", async ({ browser }) => {
  const id = stamp();
  const username = `gone_${id}`;
  const context = await isolatedContext(browser);
  const page = await context.newPage();
  await signUpAndOnboard(page, `gone-${id}@example.test`, username, PASSWORD);

  await page.goto("/settings");
  // Two steps: the first press only opens the password step.
  await page.getByRole("button", { name: "Delete account" }).click();
  const confirm = page.getByLabel("Password");
  await expect(confirm).toBeFocused();
  const remove = page.getByRole("button", { name: "Delete for good" });

  await remove.click();
  await expect(page.getByText("Enter your password.")).toBeVisible();

  await confirm.fill("not my password");
  await remove.click();
  await expect(page.getByText("That password isn't right.")).toBeVisible();

  await confirm.fill(PASSWORD);
  await remove.click();
  await expect(page).toHaveURL(/\/account-deleted$/);
  await expect(page.getByRole("heading", { name: "Your account is deleted" })).toBeVisible();

  await page.goto("/inbox");
  await expect(page).toHaveURL(/\/login/);

  await page.goto(`/u/${username}`);
  await expect(
    page.getByRole("heading", { name: "This link doesn\u2019t lead to anyone" }),
  ).toBeVisible();
  await context.close();

  // The name is retired: a new account cannot take it.
  const next = await isolatedContext(browser);
  const other = await next.newPage();
  const email = `taker-${id}@example.test`;
  await signUp(other, email, PASSWORD);
  await openEmailLink(other, await emailLinkFor(email), "Confirm email");
  await expect(other).toHaveURL(/\/onboarding$/);
  await other.getByLabel("Username").fill(username);
  await other.getByRole("button", { name: "Create my link" }).click();
  await expect(other.getByText("That username is taken.")).toBeVisible();
  await next.close();
});

test("someone who never picked a username can still delete their account", async ({ browser }) => {
  const email = `nameless-${stamp()}@example.test`;
  const context = await isolatedContext(browser);
  const page = await context.newPage();
  await signUp(page, email, PASSWORD);
  await openEmailLink(page, await emailLinkFor(email), "Confirm email");
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByRole("link", { name: "Delete your account" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page).toHaveURL(/\/account-deleted$/);

  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/login/);
  await context.close();
});
