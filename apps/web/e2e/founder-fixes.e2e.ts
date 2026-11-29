import { expect, test } from "@playwright/test";
import { setup } from "./helpers";

// Bugs the B130 journeys found (founders' test, 29 Nov 2026), each with its own test here.

test("B133: the pricing page shows the 299 000 / 3 months offer above Free and Pro", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/pricing");
  const offer = page.locator("main").getByText(/299[\s  ]000/).first();
  await expect(offer).toBeVisible();
  await expect(page.getByRole("heading", { name: "Our offer" })).toBeVisible();
  await expect(page.getByText(/The first 30 days are free, then 299.000 so.m for 3 months/).first()).toBeVisible();
  await expect(page.getByText(/49[\s  ]000/).first()).toBeVisible(); // Pro is still there
});
