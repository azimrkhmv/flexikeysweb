import { expect, test } from "@playwright/test";
import { childPress, expectNoA11yIssues, goHome, loginAs, setup } from "./helpers";

// B237 (28 Dec 2026): Home is on every child screen. In a game it asks once, without a lock. An accidental Back or a
// typed address still lands back in the games.
test("Home leads out of child mode from every screen", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_ali");
  await page.getByRole("button", { name: "Play now" }).click();
  await expect(page).toHaveURL(/\/play$/);
  const start = page.getByRole("button", { name: "Boshlash" });
  await expect(start).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/play$/);
  await page.goto("/parent");
  await expect(page).toHaveURL(/\/play$/);

  // In a game: one question, and "Keep playing" goes on with the same game.
  await childPress(start);
  const home = page.getByRole("button", { name: "Bosh sahifa", exact: true });
  await expect(page.locator("main section h2").first()).toBeVisible({ timeout: 15_000 });
  await childPress(home);
  const ask = page.getByRole("dialog", { name: "Hozircha toʻxtaymizmi?" });
  await expect(ask).toBeVisible();
  await expectNoA11yIssues(page, "go home?");
  await childPress(ask.getByRole("button", { name: "Oʻynashda davom etish" }));
  await expect(ask).toHaveCount(0);
  await expect(page).toHaveURL(/\/play$/);

  // Every other screen of child mode has Home too.
  await childPress(page.getByRole("button", { name: "Orqaga" }));
  await expect(home).toBeVisible();
  await childPress(page.getByRole("button", { name: "Orqaga" }));
  for (const name of ["Mening ovozim", "Bulut doʻkoni", "Xarita"]) {
    await childPress(page.getByRole("navigation").getByRole("button", { name }));
    await expect(home).toBeVisible();
    const box = (await home.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
  }
  await goHome(page, "uz");
  await expect(page).toHaveURL(/\/parent$/);
});

test("the header fits a small phone in a game", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_ali");
  await page.getByRole("button", { name: "Play now" }).click();
  await childPress(page.getByRole("button", { name: "Boshlash" }));
  await expect(page.locator("main section h2").first()).toBeVisible({ timeout: 15_000 });
  for (const b of await page.locator("header [data-fk-target]:visible").all()) {
    const box = (await b.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
});
