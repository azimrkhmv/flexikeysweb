import { expect, test } from "@playwright/test";
import { approvedVideo, childWithPlan, newPhone, signUp } from "./helpers";

// B129 (founders' test, 29 Nov 2026) + B146 (1 Dec 2026): against the real server, Mashqlar lists only the videos
// approved in this language. One uploaded by an admin and approved by the physiotherapist plays there and is in a
// new child's plan; the ones still waiting are not listed.

test("Mashqlar shows only approved videos; an approved video plays there and is in the plan", async ({ page }) => {
  test.setTimeout(120_000);
  await approvedVideo("putty_squeeze", "en"); // upload link, file, register; the physiotherapist approves

  await signUp(page, newPhone("96"));
  await childWithPlan(page, "Laylo"); // no safety answer: no doctor's hold
  // B129: the "plan ready" screen stays (a background load had swapped the page for a spinner and lost it).
  await expect(page.getByRole("link", { name: "Start the day" })).toBeVisible({ timeout: 15_000 });

  await page.goto("/parent/exercises");
  const main = page.locator("main").last();
  const cards = main.locator("li");
  await expect(main.getByRole("note")).toHaveCount(0); // no doctor's hold
  const putty = cards.filter({ has: page.getByRole("heading", { name: "Squeeze the putty", exact: true }) });
  await expect(putty).toContainText("In the plan");
  await expect(putty).toContainText("Checked by a specialist");
  await expect(cards.first()).toContainText("In the plan"); // the plan first
  await expect(main.getByText("Waiting for physio check")).toHaveCount(0);
  expect(await cards.count()).toBe(await cards.filter({ hasText: "Checked by a specialist" }).count());
  // The video's picture comes from the private storage (the page's security rules allow it).
  await expect.poll(() => putty.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(16);
  await putty.getByRole("button", { name: /^Play the video/ }).click();
  await expect(putty.locator("video")).toHaveAttribute("src", /putty_squeeze/);
});
