import { expect, test } from "@playwright/test";

import {
  emailCount,
  emailLinkFor,
  isolatedContext,
  openEmailLink,
  signIn,
  signUp,
  signUpAndOnboard,
  stamp,
} from "./helpers";

/**
 * Hostile and cross-browser scenarios for email links and sign-in throttling
 * (audit findings C1, C2 and C5; ADR-021, ADR-022).
 */

const PASSWORD = "correct horse battery";

test("sign-up needs the 18+ box, checked on the server", async ({ browser }) => {
  const email = `minor-${stamp()}@example.test`;
  const context = await isolatedContext(browser);
  const page = await context.newPage();
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Hintly is for people 18 and over.")).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByLabel("Email")).toHaveValue(email);
  expect(await emailCount(email)).toBe(0);
  await context.close();
});

test("loading a link changes nothing, and a used link cannot be replayed", async ({
  browser,
  request,
}) => {
  const id = stamp();
  const email = `scan-${id}@example.test`;
  const context = await isolatedContext(browser);
  const page = await context.newPage();
  await signUp(page, email, PASSWORD);
  const link = await emailLinkFor(email);

  // A mail scanner fetches the link (twice). That must not spend the token.
  for (let i = 0; i < 2; i += 1) {
    const response = await request.get(link);
    expect(response.status()).toBe(200);
    expect(response.headers()["set-cookie"] ?? "").not.toMatch(/sb-|hintly/);
  }
  await openEmailLink(page, link, "Confirm email");
  await expect(page).toHaveURL(/\/onboarding$/);

  // Replaying the same link fails and signs nobody in.
  const replay = await isolatedContext(browser);
  const replayPage = await replay.newPage();
  await openEmailLink(replayPage, link, "Confirm email");
  await expect(replayPage).toHaveURL(/\/login\?error=link$/);
  await replayPage.goto("/inbox");
  await expect(replayPage).toHaveURL(/\/login/);

  await replay.close();
  await context.close();
});

test("a confirmation link opened in another browser confirms but does not sign it in", async ({
  browser,
}) => {
  const id = stamp();
  const email = `xbrowser-${id}@example.test`;
  const started = await isolatedContext(browser);
  await signUp(await started.newPage(), email, PASSWORD);
  const link = await emailLinkFor(email);

  const phone = await isolatedContext(browser);
  const page = await phone.newPage();
  await openEmailLink(page, link, "Confirm email");
  await expect(page).toHaveURL(/\/login\?confirmed=1$/);
  await expect(page.getByText("Email confirmed. Sign in to continue.")).toBeVisible();
  await page.goto("/inbox");
  await expect(page).toHaveURL(/\/login/);

  // The owner signs in normally with their password.
  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/(onboarding|inbox)/);

  await phone.close();
  await started.close();
});

test("a confirmation link never replaces the account a browser is signed in to", async ({
  browser,
}) => {
  const id = stamp();
  const victim = { email: `v${id}@example.test`, username: `vic_${id}` };
  const attackerEmail = `attacker-${id}@example.test`;

  const victimContext = await isolatedContext(browser);
  const victimPage = await victimContext.newPage();
  await signUpAndOnboard(victimPage, victim.email, victim.username, PASSWORD);

  // The attacker signs up and sends the victim their own confirmation link.
  const attackerContext = await isolatedContext(browser);
  await signUp(await attackerContext.newPage(), attackerEmail, PASSWORD);
  const attackerLink = await emailLinkFor(attackerEmail);

  await openEmailLink(victimPage, attackerLink, "Confirm email");
  await expect(victimPage).toHaveURL(/\/auth\/confirmed\?account=other$/);
  await expect(victimPage.getByText(`v***@example.test`)).toBeVisible();

  // Still the victim's own inbox and settings.
  await victimPage.goto("/settings");
  await expect(victimPage).toHaveURL(/\/settings$/);
  await expect(victimPage.getByText(victim.username).first()).toBeVisible();

  await attackerContext.close();
  await victimContext.close();
});

test("a recovery link names the account, never signs the browser in, and signs out everywhere", async ({
  browser,
}) => {
  const id = stamp();
  const email = `r${id}@example.test`;
  const username = `rec_${id}`;
  const owner = await isolatedContext(browser);
  await signUpAndOnboard(await owner.newPage(), email, username, PASSWORD);

  const other = await isolatedContext(browser);
  const page = await other.newPage();
  await page.goto("/forgot-password");
  const before = await emailCount(email);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/we have sent it a link/)).toBeVisible();
  const link = await emailLinkFor(email, before);

  await openEmailLink(page, link, "Continue");
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.getByText("r***@example.test")).toBeVisible();

  // The recovery grant is not a session.
  await page.goto("/inbox");
  await expect(page).toHaveURL(/\/login/);

  await page.goto("/reset-password");
  const next = "a brand new passphrase";
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Repeat new password").fill(next);
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/login\?reset=1$/);
  await expect(page.getByText(/every device signed out/)).toBeVisible();

  // The grant is single use.
  await page.goto("/reset-password");
  await expect(page).toHaveURL(/\/forgot-password\?expired=1$/);

  await signIn(page, email, PASSWORD);
  await expect(page.getByText("That email and password do not match an account.")).toBeVisible();
  await signIn(page, email, next);
  await expect(page).toHaveURL(/\/inbox/);

  // Every session and security cookie is HttpOnly.
  const cookies = await other.cookies();
  const ours = cookies.filter((c) => /^(sb-|hintly-|__Host-hintly-)/.test(c.name));
  expect(ours.length).toBeGreaterThan(0);
  for (const cookie of ours) {
    expect(cookie.httpOnly, cookie.name).toBe(true);
  }

  await other.close();
  await owner.close();
});

test("guessing someone's password cannot lock them out of their own browser or recovery", async ({
  browser,
}) => {
  const id = stamp();
  const email = `t${id}@example.test`;
  const victimContext = await isolatedContext(browser);
  const victimPage = await victimContext.newPage();
  await signUpAndOnboard(victimPage, email, `tar_${id}`, PASSWORD);
  // Sign in once with the password so this browser is a known device.
  await victimContext.clearCookies({ name: /^sb-/ });
  await signIn(victimPage, email, PASSWORD);
  await expect(victimPage).toHaveURL(/\/inbox/);
  await victimContext.clearCookies({ name: /^sb-/ });

  // An attacker fails passwords from many networks until the account is throttled.
  let rejected = 0;
  let throttled = false;
  for (let i = 0; i < 14 && !throttled; i += 1) {
    const attacker = await isolatedContext(browser, `172.${16 + (i % 16)}.${i}.9`);
    const page = await attacker.newPage();
    await signIn(page, email, `wrong guess ${i}`);
    const outcome = page
      .getByRole("alert")
      .filter({ hasText: /Too many attempts|do not match an account/ });
    await expect(outcome).toBeVisible();
    throttled = ((await outcome.textContent()) ?? "").includes("Too many attempts");
    if (!throttled) {
      rejected += 1;
    }
    await attacker.close();
  }
  expect(throttled).toBe(true);
  expect(rejected).toBe(10);

  // An unknown browser with the right password is held back...
  const unknown = await isolatedContext(browser);
  const unknownPage = await unknown.newPage();
  await signIn(unknownPage, email, PASSWORD);
  await expect(unknownPage.getByText("Too many attempts.")).toBeVisible();

  // ...but recovery still works from it,
  await unknownPage.goto("/forgot-password");
  await unknownPage.getByLabel("Email").fill(email);
  await unknownPage.getByRole("button", { name: "Send reset link" }).click();
  await expect(unknownPage.getByText(/we have sent it a link/)).toBeVisible();

  // ...and the owner's known browser signs straight in.
  await signIn(victimPage, email, PASSWORD);
  await expect(victimPage).toHaveURL(/\/inbox/);

  await unknown.close();
  await victimContext.close();
});
