import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yIssues, loginAs, setup } from "./helpers";
import { answer, PLAIN, quickStart } from "./journeys/quick";
import { T } from "./journeys/guard";
import { Q_BY_ID } from "../src/content/questionnaire";
import type { Lang } from "../src/lib/translate";

// B260 (Bekzod, 30 Dec 2026): a parent may skip the questions. Four basics, then games only for the child's age; the
// home page keeps asking, and the questions can be answered later.

const QUICK = "/parent/children/new?quick=1&q=2026-10-16";
const BASICS = ["A1", "A2", "A3", "A7_langs"];
const start = async (page: Page, lang: Lang = "en") => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.evaluate((l) => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    db.children = [];
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
    localStorage.setItem("fk_lang", JSON.stringify(l));
  }, lang);
  await page.goto(QUICK);
};
const newest = (page: Page) =>
  page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    const kid = db.children.at(-1);
    const plan = db.roadmaps.filter((r: { childId: string }) => r.childId === kid.id).at(-1);
    return {
      id: kid.id as string,
      quick: plan.quick as boolean,
      allowed: plan.exercisesAllowed as boolean,
      exercises: plan.days.flatMap((d: { exercises: unknown[] }) => d.exercises).length as number,
      emptyDays: plan.days.filter((d: { games: unknown[] }) => !d.games.length).length as number,
      consent: db.consents.some((c: { childId: string; scope: string }) => c.childId === kid.id && c.scope === "health") as boolean,
    };
  });

test("the questions can be skipped: the basics, games only, and the questions again later (B260)", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(120_000);
  await start(page);
  await page.getByRole("button", { name: "Skip the questions" }).click();
  await expect(page.getByRole("heading", { name: "Just the basics" })).toBeFocused();
  await page.getByRole("button", { name: "Start with games" }).click(); // nothing answered yet: the four are marked
  await expect(page.getByText(T("intake.answerThis", {}, "en"))).toHaveCount(4);
  await page.getByRole("button", { name: "Answer the questions" }).click(); // and back
  await expect(page.getByText(/^Question 1 of/)).toBeVisible();
  await page.getByRole("button", { name: "Skip the questions" }).click();
  for (const id of BASICS) await answer(page, Q_BY_ID[id], PLAIN[id], "en");
  await expectNoA11yIssues(page, "the basics");
  await page.getByRole("button", { name: "Start with games" }).click();
  await expect(page.getByRole("heading", { name: "Laylo's plan is ready" })).toBeVisible();
  await expect(page.getByText("Four weeks of games.")).toBeVisible();
  await expect(page.getByText("You can answer the questions later")).toBeVisible();
  const skipped = await newest(page);
  expect(skipped).toMatchObject({ quick: true, allowed: false, exercises: 0, emptyDays: 0, consent: false });

  await page.goto("/parent");
  await expect(page.locator(".fk-pill")).toBeVisible(); // today's games
  const invite = page.locator(`[data-invite][data-kid='${skipped.id}']`);
  await expect(invite).toContainText("Make the plan fit Laylo");
  await expect(invite).toContainText(/Questions left: \d+\./);
  await expectNoA11yIssues(page, "home after a skip");
  await page.goto(`/parent/child/${skipped.id}#plan`);
  await expect(page.getByText("Make the plan fit Laylo")).toBeVisible();
  await page.goto("/parent");
  await invite.getByRole("link", { name: "Finish the questions" }).click();
  await expect(page.getByRole("button", { name: "I agree — continue" })).toBeVisible(); // the first screen still open
  await expect(page.getByRole("button", { name: "Skip the questions" })).toHaveCount(0); // there is a plan already
  await quickStart(page, PLAIN, "en");
  expect(await newest(page)).toMatchObject({ quick: true, allowed: true });
  await page.goto("/parent");
  await expect(page.locator(".fk-pill")).toBeVisible();
  await expect(invite).toHaveCount(0);
});

test("skipping half way needs nothing more, and gives no exercises although the parent agreed (B260)", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(90_000);
  await start(page);
  await quickStart(page, PLAIN, "en", "B8");
  await page.getByRole("button", { name: "Skip the questions" }).click();
  await expect(page.getByRole("heading", { name: "Laylo's plan is ready" })).toBeVisible();
  expect(await newest(page)).toMatchObject({ allowed: false, exercises: 0, consent: true });
  await page.goto("/parent");
  await expect(page.locator("[data-invite]")).toContainText("Make the plan fit Laylo");
});

for (const lang of ["en", "ru", "uz"] as const)
  test(`the skip and the home page after it fit a phone and a low window (B260, ${lang})`, { tag: "@desktop" }, async ({ page }, info) => {
    test.setTimeout(90_000);
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const shot = async (name: string) => void (await page.screenshot({ path: info.outputPath(`${lang}-${name}.png`) }));
    await start(page, lang);
    const skip = page.getByRole("button", { name: T("quick.skip", {}, lang) });
    for (const [width, height] of [[320, 640], [360, 740], [1263, 580]]) {
      await page.setViewportSize({ width, height });
      // Seen on the first question without scrolling, and not behind the menu at the bottom.
      await expect(skip).toBeInViewport({ ratio: 1 });
      const seen = () =>
        skip.evaluate((b) => {
          const box = b.getBoundingClientRect();
          return [box.top + 10, box.bottom - 10].every((y) => b.contains(document.elementFromPoint(box.left + box.width / 2, y)));
        });
      await expect.poll(seen, `the link, ${width}`).toBe(true);
      expect(await sideways(), `questions, ${width}`).toBeLessThanOrEqual(0);
      await shot(`question-${width}`);
    }
    await skip.click();
    for (const id of BASICS) await answer(page, Q_BY_ID[id], PLAIN[id], lang);
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await sideways(), "basics").toBeLessThanOrEqual(0);
    await shot("basics-320");
    await page.getByRole("button", { name: T("quick.skip.go", {}, lang) }).click();
    await expect(page.getByRole("heading", { name: T("intake.ready.title", { name: "Laylo" }, lang) })).toBeVisible();
    await page.goto("/parent");
    await expect(page.locator("[data-invite]")).toBeVisible();
    for (const [width, height] of [[320, 640], [360, 740]]) {
      await page.setViewportSize({ width, height });
      expect(await sideways(), `home, ${width}`).toBeLessThanOrEqual(0);
      await shot(`home-${width}`);
    }
    for (const [width, height] of [[1263, 580], [1024, 768], [1366, 625], [1536, 730], [1920, 950]]) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${width} x ${height}`).toBeLessThanOrEqual(0);
      await expect(page.locator(".fk-pill")).toBeInViewport({ ratio: 1 });
      if (width === 1263) await shot("home-1263");
    }
  });

test("every way to a new child leads to the questions that can be skipped, also through the sign-in (B263)", { tag: "@desktop" }, async ({ page }) => {
  await start(page);
  await page.goto("/parent/levels");
  await expect(page.locator("main a[href^='/parent/children/new']")).toHaveAttribute("href", "/parent/children/new?quick=1");
  await page.evaluate(() => localStorage.clear()); // signed out
  await page.goto(QUICK);
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent(QUICK)}`);
});

test("the skip stands beside the start button, before the first question (B264)", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(60_000);
  await start(page);
  const skip = page.getByRole("link", { name: "Skip the questions" });
  for (const path of ["/parent", "/parent/week"]) {
    await page.goto(path);
    for (const [width, height] of [[1263, 580], [360, 640], [320, 640], [493, 537]]) {
      await page.setViewportSize({ width, height });
      await expect(skip).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("link", { name: "Start, 2 minutes" })).toBeInViewport({ ratio: 1 });
    }
    await expectNoA11yIssues(page, `the first screen, ${path}`);
  }
  await expect(skip).toHaveAttribute("href", "/parent/children/new?quick=1&skip=1");
  await page.goto(`${QUICK}&skip=1`);
  await expect(page.getByRole("heading", { name: "Just the basics" })).toBeVisible();
  await page.getByRole("button", { name: "Answer the questions" }).click();
  await expect(page.getByText(/^Question 1 of/)).toBeVisible();
});
