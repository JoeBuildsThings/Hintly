import { randomInt } from "node:crypto";

import { type Browser, type BrowserContext, type Page, expect } from "@playwright/test";

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type MailpitSearch = { messages?: Array<{ ID: string }> };
type MailpitMessage = { HTML: string };

/** Reads the newest email sent to `address` from the local Mailpit inbox. */
export async function emailLinkFor(address: string, after = 0): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const search = (await (
      await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`)
    ).json()) as MailpitSearch & { messages_count?: number };
    const messages = search.messages ?? [];
    const id = messages.length > after ? messages[0]?.ID : undefined;
    if (id) {
      const message = (await (
        await fetch(`${MAILPIT_URL}/api/v1/message/${id}`)
      ).json()) as MailpitMessage;
      const href = /href="([^"]+)"/.exec(message.HTML)?.[1];
      if (href) {
        return href.replaceAll("&amp;", "&");
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No email arrived for ${address}`);
}

/** Number of emails Mailpit holds for `address`. */
export async function emailCount(address: string): Promise<number> {
  const search = (await (
    await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`)
  ).json()) as MailpitSearch;
  return search.messages?.length ?? 0;
}

/** A browser context with its own client address, so rate limits are not shared. */
export async function isolatedContext(browser: Browser, ip?: string): Promise<BrowserContext> {
  return browser.newContext({
    extraHTTPHeaders: {
      "x-real-ip": ip ?? `10.${randomInt(0, 256)}.${randomInt(0, 256)}.${randomInt(1, 255)}`,
    },
  });
}

/** Opens an email link and presses the confirmation button on /auth/confirm. */
export async function openEmailLink(page: Page, link: string, button: string): Promise<void> {
  await page.goto(link);
  await expect(page).toHaveURL(/\/auth\/confirm\?/);
  await page.getByRole("button", { name: button }).click();
}

export async function signUp(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByLabel(/18 or older/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/check-email$/);
}

export async function signUpAndOnboard(
  page: Page,
  email: string,
  username: string,
  password: string,
): Promise<void> {
  await signUp(page, email, password);
  await openEmailLink(page, await emailLinkFor(email), "Confirm email");
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Username").fill(username);
  await page.getByRole("button", { name: "Create my link" }).click();
  await expect(page).toHaveURL(/\/inbox\?welcome=1$/);
}

export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export function stamp(): string {
  return `${Date.now().toString(36)}${randomInt(0, 1296).toString(36)}`;
}
