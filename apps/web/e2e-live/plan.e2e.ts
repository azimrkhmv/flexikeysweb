import { expect, test } from "@playwright/test";
import { approvedVideo, childWithPlan, newPhone, signUp, onFreePro } from "./helpers";

// B6: the parent sees the real 4-week plan the server built, with the approved exercises in it.

test("a parent sees the real 4-week plan from the server", async ({ page }) => {
  test.setTimeout(120_000);
  await approvedVideo("putty_squeeze", "en"); // a physiotherapist approved its English video

  await signUp(page, newPhone("98"));
  await onFreePro(page); // all 4 weeks (Free has the first, A7.2)
  const child = await childWithPlan(page, "Aziz");

  await page.goto(`/parent/child/${child}`); // B233: the ready screen starts the day; the 4 weeks are on the child's page

  await expect(page.getByRole("heading", { name: "Why this plan" })).toBeVisible();
  for (let w = 1; w <= 4; w++) {
    await page.getByRole("button", { name: `Week ${w}` }).click();
    const days = page.locator('[data-plan-day]:not([data-games="0"])'); // the week's day cards (B140), each with its games
    await expect(days).toHaveCount(7);
  }
  // The approved exercise, by name, from the server: the cards show only how many, the day page names them (B140).
  await page.locator('[data-plan-day]:not([data-exercises="0"]) a').first().click();
  await expect(page.getByText("Squeeze the putty").first()).toBeVisible();
});
