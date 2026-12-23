import { expect, test } from "@playwright/test";
import { PLAIN, quickStart } from "../e2e/journeys/quick";
import { fromServer, newPhone, signUp } from "./helpers";

// B4: the parent questions against the real server: answer half, stop, come back later, finish, get a plan.

test("a parent answers half the questions, stops, continues later and gets a plan", async ({ page }) => {
  test.setTimeout(120_000);
  await signUp(page, newPhone("95"));
  await page.goto("/parent/children/new?quick=1");
  await quickStart(page, { ...PLAIN, A1: "Aziz" }, "en", "B6"); // name, birth date, ... the consent: then stop
  const childId = new URL(page.url()).searchParams.get("child")!;

  // Stop halfway: a new page load knows nothing but what the server saved.
  await page.goto(`/parent/child/${childId}#plan`);
  await page.reload();
  // B127: the "Finish the questions" card.
  await expect(page.getByText("Finish the questions", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page.getByText(/seizures/).first()).toBeVisible(); // back where the parent stopped

  await quickStart(page, { ...PLAIN, A1: "Aziz" }, "en");
  await expect(page.getByRole("heading", { name: "Aziz's plan is ready" })).toBeVisible();
  const plan = await fromServer(page, `/children/${childId}/plan`);
  expect([plan.days.length, plan.freeDays]).toEqual([28, null]); // a new family has Pro free for 14 days (B216): all 4 weeks
});