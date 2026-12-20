import { type APIRequestContext, type Page, expect, test } from "@playwright/test";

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
