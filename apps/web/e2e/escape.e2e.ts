import { expect, test } from "@playwright/test";
import { childPress, loginAs, setup } from "./helpers";

// Escape closes popups and dialogs where closing is safe; focus returns to what opened them.
test.describe("Escape key", { tag: "@desktop" }, () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test("notifications popover: Escape and outside click close it", async ({ page }) => {
    await loginAs(page, "Parent");
    const bell = page.getByRole("button", { name: /^Notifications/ });
    await bell.click();
    await expect(bell).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(bell).toHaveAttribute("aria-expanded", "false");
    await expect(bell).toBeFocused();
    await bell.click();
    await page.getByRole("heading", { level: 1 }).click();
    await expect(bell).toHaveAttribute("aria-expanded", "false");
  });

  test("child mode: Escape continues playing from the pause menu and from the question at Home — it never exits", async ({ page }) => {
    await loginAs(page, "Parent");
    await page.goto("/parent/child/ch_ali");
    await page.getByRole("button", { name: "Play now" }).click();
    const pause = page.getByRole("button", { name: "Pauza" });
    await childPress(pause);
    await expect(page.getByRole("dialog", { name: "Pauza" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(pause).toBeFocused();

    await childPress(page.getByRole("button", { name: "Boshlash" }));
    await expect(page.locator("main section h2").first()).toBeVisible({ timeout: 15_000 });
    await childPress(page.getByRole("button", { name: "Bosh sahifa", exact: true }));
    await expect(page.getByRole("dialog", { name: "Hozircha toʻxtaymizmi?" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/play$/);
  });
});

test("mobile marketing menu: Escape and outside click close it", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/en");
  const toggle = page.getByLabel("Menu", { exact: true }).and(page.locator("summary"));
  const link = page.locator("details").getByRole("link", { name: "Pricing" });
  await toggle.click();
  await expect(link).toBeVisible();
  await page.waitForTimeout(150); // <details> reports "toggle" asynchronously (see below)
  await page.keyboard.press("Escape");
  await expect(link).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(link).toBeVisible();
  await page.waitForTimeout(150); // <details> reports "toggle" asynchronously; a person can't click faster than this
  await page.mouse.click(20, 760); // outside the open menu
  await expect(link).toBeHidden();
});
