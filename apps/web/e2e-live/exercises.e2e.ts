import { expect, test } from "@playwright/test";
import { exerciseList } from "../src/content/exercises";
import { abilities, approvedVideo, childStep, goals, healthAndSafety, newPhone, signUp, skip } from "./helpers";

// B129 (founders' test, 29 Nov 2026): Mashqlar lists every exercise of the library against the real server (before,
// live mode hid all that had no approved video, so the page was empty). A video uploaded by an admin and approved
// by the physiotherapist plays there and is in a new child's plan; the others wait for the physio check.

test("Mashqlar shows the whole library; an approved video plays there and is in the plan", async ({ page }) => {
  test.setTimeout(120_000);
  await approvedVideo("putty_squeeze", "en"); // upload link, file, register; the physiotherapist approves

  await signUp(page, newPhone("96"));
  await childStep(page, "Laylo");
  await healthAndSafety(page); // no safety block
  for (const step of ["talking", "hands and moving", "seeing, hearing, daily life"]) await abilities(page, step);
  await goals(page);
  for (let i = 0; i < 3; i++) await skip(page);
  await page.getByRole("button", { name: "Make the plan" }).click();
  // B129: the "plan ready" screen stays (a background load had swapped the page for a spinner and lost it).
  await expect(page.getByRole("link", { name: "See the plan" })).toBeVisible({ timeout: 15_000 });

  await page.goto("/parent/exercises");
  const main = page.locator("main").last();
  const cards = main.locator("li");
  await expect(cards).toHaveCount(exerciseList().length);
  await expect(main.getByRole("note")).toHaveCount(0); // no doctor's hold
  const putty = cards.filter({ has: page.getByRole("heading", { name: "Squeeze the putty", exact: true }) });
  await expect(putty).toContainText("In the plan");
  await expect(putty).not.toContainText("Waiting for physio check");
  await expect(cards.first()).toContainText("In the plan"); // the plan first
  expect(await cards.filter({ hasText: "Waiting for physio check" }).count()).toBeGreaterThan(0);
  await putty.getByRole("button", { name: /^Play the video/ }).click();
  await expect(putty.locator("video")).toHaveAttribute("src", /putty_squeeze/);
});
