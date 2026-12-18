import { type Page, expect, test } from "@playwright/test";

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type MailpitSearch = { messages?: Array<{ ID: string }> };
type MailpitMessage = { HTML: string };

/** Reads the newest email sent to `address` from the local Mailpit inbox. */
async function emailLinkFor(address: string): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const search = (await (
      await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`)
    ).json()) as MailpitSearch;
    const id = search.messages?.[0]?.ID;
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

async function signUpAndOnboard(page: Page, email: string, username: string, password: string) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/check-email$/);

  await page.goto(await emailLinkFor(email));
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Username").fill(username);
  await page.getByRole("button", { name: "Create my link" }).click();
  await expect(page).toHaveURL(/\/inbox\?welcome=1$/);
}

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
  await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();

  // A visitor with no account sends a message, including markup.
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(`/u/${username}`);
  await expect(visitor.getByRole("heading", { name: `@${username}` })).toBeVisible();
  const body = `<img src=x onerror=alert(1)> Thanks for the talk ${stamp}`;
  await visitor.getByLabel(`Your message to @${username}`).fill(body);
  await visitor.getByRole("button", { name: "Send anonymously" }).click();
  await expect(visitor.getByText(/^Sent\./)).toBeVisible();

  // The visitor cannot open the inbox.
  await visitor.goto("/inbox");
  await expect(visitor).toHaveURL(/\/login/);

  // The recipient sees it as unread, opens it as plain text, and it becomes read.
  await page.goto("/inbox");
  const messages = page.getByRole("list", { name: "Messages" });
  await expect(messages.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Inbox.*1 unread/ })).toBeVisible();
  await messages.getByRole("link").click();
  await expect(page.locator("article")).toContainText(body);
  await expect(page.locator("article img")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /unread/ })).toHaveCount(0, { timeout: 10_000 });

  // Pausing is enforced: the public page refuses new messages.
  await page.goto("/settings");
  await page.getByRole("button", { name: "Pause new messages" }).click();
  await expect(page.getByRole("button", { name: "Resume messages" })).toBeVisible();
  await visitor.goto(`/u/${username}`);
  await expect(visitor.getByText("This inbox is paused.")).toBeVisible();
  await expect(visitor.getByRole("button", { name: "Send anonymously" })).toHaveCount(0);
  await page.getByRole("button", { name: "Resume messages" }).click();
  await expect(page.getByRole("button", { name: "Pause new messages" })).toBeVisible();

  // Deleting removes the message for good.
  await page.goto("/inbox");
  await messages.getByRole("link").click();
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/);
  const messageUrl = page.url();
  await page.getByRole("button", { name: "Delete message" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL(/\/inbox\?deleted=1$/);
  await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();
  // Streamed responses keep HTTP 200 in browsers, so check what renders.
  await page.goto(messageUrl);
  await expect(page.getByRole("heading", { name: "This page does not exist" })).toBeVisible();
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
  await expect(visitor.getByText(/^Sent\./)).toBeVisible();
  await visitorContext.close();

  await page.goto("/inbox");
  await page.getByRole("list", { name: "Messages" }).getByRole("link").click();
  await expect(page).toHaveURL(/\/inbox\/[0-9a-f-]{36}$/);
  const messageUrl = page.url();

  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  await signUpAndOnboard(otherPage, other.email, other.username, password);
  await otherPage.goto(messageUrl);
  await expect(otherPage.getByRole("heading", { name: "This page does not exist" })).toBeVisible();
  await expect(otherPage.getByText("for the owner only")).toHaveCount(0);
  await otherContext.close();
});
