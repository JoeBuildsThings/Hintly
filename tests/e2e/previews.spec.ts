import { type APIRequestContext, type Page, expect, test } from "@playwright/test";

import { signUpAndOnboard } from "./helpers";

/** Reads the width and height from a PNG's IHDR chunk. */
function pngSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(1, 4).toString("ascii")).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

async function metaImage(page: Page, property: string): Promise<string> {
  const content = await page
    .locator(`meta[property="${property}"], meta[name="${property}"]`)
    .first()
    .getAttribute("content");
  expect(content).toBeTruthy();
  return new URL(content ?? "").pathname + new URL(content ?? "").search;
}

async function fetchPng(request: APIRequestContext, path: string): Promise<Buffer> {
  const response = await request.get(path);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  const bytes = await response.body();
  expect(pngSize(bytes)).toEqual({ width: 1200, height: 630 });
  return bytes;
}

test("the home page previews with a 1200x630 image", async ({ page, request }) => {
  await page.goto("/");
  await fetchPng(request, await metaImage(page, "og:image"));
});

test("each profile link previews with its own image", async ({ page, browser, request }) => {
  const stamp = Date.now().toString(36);
  const username = `og_${stamp}`;
  await signUpAndOnboard(page, `og-${stamp}@example.test`, username, "correct horse battery");

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/u/${username}`);
  const ogPath = await metaImage(visitor, "og:image");
  const twitterPath = await metaImage(visitor, "twitter:image");
  expect(ogPath).toMatch(new RegExp(`^/u/${username}/opengraph-image`));
  expect(twitterPath).toMatch(new RegExp(`^/u/${username}/opengraph-image`));

  const theirs = await fetchPng(request, ogPath);
  await visitor.goto("/");
  const generic = await fetchPng(request, await metaImage(visitor, "og:image"));
  expect(theirs.equals(generic)).toBe(false);
  await visitor.context().close();
});

test("unknown and malformed profile links still preview", async ({ request }) => {
  for (const path of ["/u/nobody_here_123/opengraph-image", "/u/%25bad/opengraph-image"]) {
    await fetchPng(request, path);
  }
});
