import { expect, test } from "@playwright/test";

test("the home page labels its example cards and lets visitors pause the moving prompts", async ({
  page,
}) => {
  await page.goto("/");
  const example = page.getByRole("img", { name: /^Example:/ });
  await expect(example).toBeVisible();
  await expect(example.getByText("Example", { exact: true })).toHaveCount(2);

  const strip = page.locator(".marquee");
  await expect(strip).toHaveCSS("animation-play-state", "running");
  // Keyboard: the switch is focusable and toggles with Space.
  const pause = page.getByRole("checkbox", { name: "Pause the moving prompts" });
  await pause.focus();
  await page.keyboard.press("Space");
  await expect(pause).toBeChecked();
  await expect(strip).toHaveCSS("animation-play-state", "paused");
  // Pointer: tapping the 48px switch plays it again.
  await page.locator("label", { has: pause }).click();
  await expect(pause).not.toBeChecked();
  await expect(strip).toHaveCSS("animation-play-state", "running");
});
