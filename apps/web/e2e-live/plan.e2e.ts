import { expect, test } from "@playwright/test";
import { approvedVideo, childWithPlan, newPhone, signUp, startTrial } from "./helpers";

// B6: the parent sees the real 4-week plan the server built, with the approved exercises in it.

test("a parent sees the real 4-week plan from the server", async ({ page }) => {
  test.setTimeout(120_000);
  await approvedVideo("putty_squeeze", "en"); // a physiotherapist approved its English video

  await signUp(page, newPhone("98"));
  await startTrial(page); // all 4 weeks (Free has the first, A7.2)
  await childWithPlan(page, "Aziz");

  await page.getByRole("link", { name: "See the plan" }).click();

  await expect(page.getByRole("heading", { name: "Why this plan" })).toBeVisible();
  let putty = 0;
  for (let w = 1; w <= 4; w++) {
    await page.getByRole("button", { name: `Week ${w}` }).click();
    const days = page.getByRole("tabpanel").locator("li").filter({ has: page.getByText("Games", { exact: true }) }); // not the menu's "Games" (B96)
    await expect(days).toHaveCount(7);
    putty += await page.getByText("Squeeze the putty").count();
  }
  expect(putty).toBeGreaterThan(0); // the approved exercise, by name, from the server
});
