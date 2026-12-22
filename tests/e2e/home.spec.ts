import { expect, test } from "@playwright/test";

test("the home page labels its example, and nothing on it keeps moving", async ({ page }) => {
  await page.goto("/");
  const example = page.getByRole("img", { name: /^Example:/ });
  await expect(example).toBeVisible();
  await expect(example.getByText("Example", { exact: true })).toBeVisible();
  const endless = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getTiming().iterations === Infinity).length,
  );
  expect(endless).toBe(0);
});
