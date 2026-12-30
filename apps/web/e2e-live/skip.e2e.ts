import { expect, test } from "@playwright/test";
import { answer, PLAIN, quickStart } from "../e2e/journeys/quick";
import { Q_BY_ID } from "../src/content/questionnaire";
import { fromServer, newPhone, signUp } from "./helpers";

// B260: the questions skipped on the real server. Games only and no health consent; answered later, a fuller plan.

test("a parent skips the questions, plays, and answers them later", async ({ page }) => {
  test.setTimeout(120_000);
  await signUp(page, newPhone("93"));
  await page.goto("/parent/children/new?quick=1");
  await page.getByRole("button", { name: "Skip the questions" }).click();
  for (const id of ["A1", "A2", "A3", "A7_langs"]) await answer(page, Q_BY_ID[id], PLAIN[id], "en");
  await page.getByRole("button", { name: "Start with games" }).click();
  await expect(page.getByRole("heading", { name: "Laylo's plan is ready" })).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/child=/);
  const child = new URL(page.url()).searchParams.get("child")!;
  const first = await fromServer(page, `/children/${child}/plan`);
  expect(first).toMatchObject({ quick: true, exercisesAllowed: false });
  expect(first.days.every((d: { games: unknown[]; exercises: unknown[] }) => d.games.length > 0 && !d.exercises.length)).toBe(true);
  expect((await fromServer(page, `/children/${child}/consents`)).health).toBe(false);

  await page.goto("/parent");
  await expect(page.locator(".fk-pill")).toBeVisible();
  const invite = page.locator(`[data-invite][data-kid='${child}']`);
  await expect(invite).toContainText("Make the plan fit Laylo");
  await invite.getByRole("link", { name: "Finish the questions" }).click();
  await expect(page.getByRole("button", { name: "I agree — continue" })).toBeVisible(); // the first screen still open
  await quickStart(page, PLAIN, "en");
  const second = await fromServer(page, `/children/${child}/plan`);
  expect(second).toMatchObject({ quick: true, exercisesAllowed: true });
  expect(second.id).not.toBe(first.id);
  await page.goto("/parent");
  await expect(page.locator(".fk-pill")).toBeVisible();
  await expect(invite).toHaveCount(0);
});
