import { expect, test, type Page } from "@playwright/test";
import { childPress, expectNoA11yIssues, loginAs, setup } from "./helpers";

// B239 (28 Dec 2026): how hard the games are, 1 to 10 for every area. FlexiKeys sets it, an adult may correct it, and the
// games are really played at that level. The therapist's level stands against the parent's; Free has levels 1 to 3.

const area = (page: Page, name: string) => page.locator(`[data-area="${name}"]`);
const level = (page: Page, name: string) => area(page, name).locator("[data-level]");
interface Saved { childId: string; area: string; aim?: number; aimBy?: string }
const saved = (page: Page, name: string) =>
  page.evaluate((a) => (JSON.parse(localStorage.getItem("fk_db_v1")!).skills as Saved[]).find((s) => s.childId === "ch_ali" && s.area === a), name);

test("a parent corrects a level and gives it back to FlexiKeys", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/more");
  await page.locator("main").last().getByRole("link", { name: /Game levels/ }).click();
  await expect(page).toHaveURL("/parent/levels");
  const memory = area(page, "memory");
  await expect(level(page, "memory")).toHaveAttribute("data-level", "1");
  await expect(memory.getByText("Automatic", { exact: true })).toBeVisible();
  await expect(memory.getByRole("button", { name: "Easier: Memory" })).toBeDisabled();

  const harder = memory.getByRole("button", { name: "Harder: Memory" });
  for (let i = 0; i < 3; i++) await harder.click();
  await expect(level(page, "memory")).toHaveAttribute("data-level", "4");
  await expect(memory.getByText("Set by hand")).toBeVisible();
  await expect(memory.getByText(/^FlexiKeys found level 1\./)).toBeVisible();
  await expect.poll(async () => (await saved(page, "memory"))?.aimBy).toBe("parent");
  await page.reload();
  await expect(level(page, "memory")).toHaveAttribute("data-level", "4");
  // The other areas did not move, and nobody reads a mark: no "4 / 10" and no percentage (rule 1).
  await expect(area(page, "reasoning").getByText("Automatic", { exact: true })).toBeVisible();
  expect(await page.locator("main").last().innerText()).not.toMatch(/\d\s?%|\d\s?\/\s?10/);
  await expectNoA11yIssues(page, "game levels");

  await memory.getByRole("button", { name: "Back to automatic: Memory" }).click();
  await expect(level(page, "memory")).toHaveAttribute("data-level", "1");
  await expect(memory.getByText("Automatic", { exact: true })).toBeVisible();
  await expect.poll(async () => (await saved(page, "memory"))?.aim).toBeUndefined();

  // The example is played at its level, and leads back here.
  await area(page, "attention").getByRole("link", { name: /^Try/ }).click();
  await expect(page).toHaveURL(/\/demo\/games\?game=odd_one_out&step=3&from=levels/, { timeout: 15_000 });
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL("/parent/levels");
});

test("leaving the page right after a press still saves it", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/levels");
  await area(page, "reasoning").getByRole("button", { name: "Harder: Reasoning" }).click();
  await page.getByRole("link", { name: "Overview" }).first().click();
  await expect(page).toHaveURL("/parent");
  await expect.poll(async () => (await saved(page, "reasoning"))?.aimBy).toBe("parent");
});

test("the therapist's level stands against the parent's", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Therapist");
  await page.goto("/therapist/child/ch_ali");
  await expect(page.getByRole("heading", { name: "Game levels", level: 2 })).toBeVisible();
  await area(page, "literacy").getByRole("button", { name: "Easier: Language" }).click();
  await expect(area(page, "literacy").getByText("Set by the therapist")).toBeVisible();
  await expect.poll(async () => (await saved(page, "literacy"))?.aimBy).toBe("therapist");

  await loginAs(page, "Parent");
  await page.goto("/parent/levels");
  const language = area(page, "literacy");
  await expect(language.getByText("The therapist chose this level, so only they can change it for now.")).toBeVisible();
  for (const name of ["Easier: Language", "Harder: Language"]) await expect(language.getByRole("button", { name })).toBeDisabled();
  await expect(language.getByRole("button", { name: /Back to automatic/ })).toHaveCount(0);
});

test("Free stops at level 3, and says why", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    db.familyPlans = [];
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  });
  await page.goto("/parent/levels");
  await expect(page.getByText("Free has levels 1 to 3. Levels 4 to 10 come with Pro.")).toBeVisible();
  const harder = area(page, "memory").getByRole("button", { name: "Harder: Memory" });
  await harder.click();
  await harder.click();
  await expect(level(page, "memory")).toHaveAttribute("data-level", "3");
  await expect(harder).toBeDisabled();
});

test("the day's game is played at the level that was picked", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/levels");
  for (let i = 0; i < 4; i++) await area(page, "attention").getByRole("button", { name: "Harder: Attention" }).click();
  await expect(level(page, "attention")).toHaveAttribute("data-level", "7");
  await expect.poll(async () => (await saved(page, "attention"))?.aimBy).toBe("parent");

  await page.goto("/play");
  await page.evaluate(() => sessionStorage.setItem("fk_planned_game", "run=find_same.0&day=3&date=2026-09-29"));
  await page.reload();
  await childPress(page.getByRole("button", { name: /Ali/ }).first());
  // Level 7 is Tree 2. The try is sent a few seconds after the last press.
  const tries = () =>
    page.evaluate(() =>
      (JSON.parse(localStorage.getItem("fk_db_v1")!).tries as { childId: string; game: string; tier?: number; step?: number }[])
        .filter((t) => t.childId === "ch_ali" && t.game === "find_same")
        .map((t) => `${t.tier}.${t.step}`),
    );
  const before = (await tries()).length;
  const target = page.locator("main [data-fk-target]:not([disabled])").last();
  await expect(page.getByRole("progressbar")).toBeVisible({ timeout: 15_000 }); // the greeting goes on by itself
  await childPress(target);
  await expect.poll(async () => (await tries()).slice(before)[0], { timeout: 15_000 }).toBe("3.2");
});