import { expect, test, type Page } from "@playwright/test";

// B262: Cloudy's winter hat and the snow, by the device's date (15 December to 14 January).

const hats = (page: Page) => page.locator(".fk-winter-hat:visible");
const open = async (page: Page, day: string, path: string) => {
  await page.clock.setFixedTime(new Date(`${day}T10:00:00+05:00`));
  await page.goto(path);
};

test("the hat and the snow are there in the holidays and gone after them", async ({ page }) => {
  await open(page, "2026-12-31", "/en");
  await expect(hats(page).first()).toBeVisible();
  await expect(page.locator(".fk-snow")).toBeVisible();
  // Snow never takes a click from what is under it.
  await page.getByRole("link", { name: "Try a demo" }).first().click();
  await expect(page).toHaveURL(/\/demo/);

  await open(page, "2027-01-15", "/en");
  await expect(page.locator(".fk-hero-him svg")).toBeVisible();
  await expect(hats(page)).toHaveCount(0);
  await expect(page.locator(".fk-snow")).toBeHidden();
});

test("on the parent's home page; still when movement is off; no snow on the child's page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "2026-12-31", "/login?demo=parent");
  await expect(page).toHaveURL(/\/parent/);
  await expect(hats(page).first()).toBeVisible();
  const flake = page.locator(".fk-snow i").first();
  await expect(flake).toHaveCSS("animation-name", "none");
  await expect(flake.locator("svg")).toHaveCSS("animation-name", "none");
  await open(page, "2026-12-31", "/play");
  await expect(hats(page).first()).toBeVisible();
  await expect(page.locator(".fk-snow")).toHaveCount(0);
});
