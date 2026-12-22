import { expect, test, type Page } from "@playwright/test";
import { loginAs, setup } from "./helpers";

// B214: Google Play allows no price and no way to pay inside the Android app but its own. The app is known by its
// browser name (apps/app/capacitor.config.js). The Home Kit is a real box: its price may stay.

const PRICES = /\d[\d\s,.]*so['’ʻ]m|Write to us to pay|Pay for|Payment is simulated|price is not final/i;
/** What a person can read on the page, without the Home Kit's part. */
const shown = (page: Page) =>
  page.evaluate(() => {
    const kit = document.querySelector<HTMLElement>("[aria-labelledby=kit]");
    if (kit) kit.style.display = "none";
    return document.body.innerText;
  });

test.describe("inside the Android app", () => {
  test.use({ userAgent: "Mozilla/5.0 (Linux; Android 15; wv) Chrome/143.0.0.0 Mobile Safari/537.36 FlexiKeysApp/1.0.0" });

  test("no page shows a price or a way to pay", async ({ page }) => {
    await setup(page);
    for (const path of ["/en", "/en/pricing"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await shown(page), path).not.toMatch(PRICES);
    }
    await loginAs(page, "Parent");
    for (const familyPlans of [[{ familyId: "fam_1", trialStartedAt: "2026-01-01T00:00:00Z" }], []]) {
      await page.evaluate((plans) => {
        const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
        db.familyPlans = plans; // the free days are over; then: never tried Pro
        localStorage.setItem("fk_db_v1", JSON.stringify(db));
      }, familyPlans);
      await page.goto("/parent");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await shown(page), "/parent").not.toMatch(PRICES);
      await page.goto("/parent/billing");
      await expect(page.getByText("Your family is on Free", { exact: true })).toBeVisible();
      expect(await shown(page), "/parent/billing").not.toMatch(PRICES);
    }
    await expect(page.getByRole("button", { name: "Try Pro free for 14 days" })).toBeVisible(); // free, so it stays
  });
});

test("in a normal browser the prices are there", async ({ page }) => {
  await setup(page);
  await page.goto("/en/pricing");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await shown(page)).toMatch(PRICES);
});
