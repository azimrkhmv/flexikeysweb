import { expect, test, type Page } from "@playwright/test";
import { childPress, expectNoA11yIssues, loginAs, setup } from "./helpers";

// B238 (28 Dec 2026): progress is a path of islands that climbs. Home shows today's island with the next days above it,
// /parent/path the whole plan, the child's map its levels, and between two games today's games.

/** Animations that run inside `root` right now. */
const moving = (page: Page, root: string) =>
  page.evaluate((r) => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest(r) && a.playState === "running").length, root);

test("home: the next days wait above today's island and lead to the whole path", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await expect(page.locator("[data-ahead] .fk-ahead").first()).toBeVisible();
  await expect(page.locator("[data-ahead]").getByText("Tomorrow")).toBeVisible();
  await expect(page.locator("[data-arrive]")).toHaveCount(0); // the first visit: nothing to arrive from
  await page.getByRole("link", { name: /Day 4 of 28/ }).click();
  await expect(page).toHaveURL("/parent/path/ch_ali");

  const days = page.locator(".fk-journey a.fk-day");
  await expect(days).toHaveCount(28);
  const now = page.locator(".fk-journey [aria-current=date]");
  await expect(now).toHaveCount(1);
  await expect(now).toBeInViewport(); // the page opens at today
  // The path climbs: tomorrow is above today, yesterday below.
  const y = async (i: number) => (await days.nth(i).boundingBox())!.y;
  expect(await y(4)).toBeLessThan(await y(3));
  expect(await y(2)).toBeGreaterThan(await y(3));
  await expectNoA11yIssues(page, "the path of 28 days");

  await days.nth(5).press("Enter"); // the islands float, so a test cannot wait until one stands still
  await expect(page).toHaveURL("/parent/plan/ch_ali/2026-10-01");
  await page.goBack();
  await page.locator(".fk-journey").getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL("/parent");
});

test("a new day arrives once; a finished day has its star", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    const plan = db.roadmaps.find((r: { childId: string }) => r.childId === "ch_ali");
    const d = plan.days[2];
    const at = new Date().toISOString();
    db.tasksDone = d.exercises.map((e: { videoId: string }, i: number) => ({ id: `t${i}`, childId: "ch_ali", roadmapId: plan.id, day: 2, videoId: e.videoId, at }));
    db.gamesDone = d.games.map((_: unknown, index: number) => ({ id: `g${index}`, childId: "ch_ali", roadmapId: plan.id, day: 2, index, at }));
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
    localStorage.setItem("fk_path_ch_ali", "2"); // yesterday this device showed the third day
  });
  await page.goto("/parent");
  await expect(page.locator("[data-arrive]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator("[data-ahead]")).toHaveCount(1);
  await expect(page.locator("[data-arrive]")).toHaveCount(0);
  await page.goto("/parent/path/ch_ali");
  await expect(page.locator(".fk-day-star")).toHaveCount(1);
  await expect(page.locator("a.fk-day").nth(2)).toHaveAccessibleName(/done/);
  await expect(page.locator("a.fk-day").nth(1)).not.toHaveAccessibleName(/done|missed/); // a day that was not done says nothing
});

for (const [width, height] of [[360, 640], [390, 844], [1366, 768]] as const)
  test(`"Start the day" is on the first screen at ${width} × ${height}`, { tag: "@desktop" }, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await setup(page);
    await loginAs(page, "Parent");
    const start = (await page.getByRole("link", { name: "Start the day" }).boundingBox())!;
    const menu = await page.locator(".fk-tabbar").boundingBox();
    expect(start.y + start.height).toBeLessThanOrEqual(menu?.y ?? height);
  });

test("the child's map climbs, with Cloudy on the level of now", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_ali");
  await page.getByRole("button", { name: "Play now" }).click();
  await childPress(page.getByRole("button", { name: "Boshlash" }));
  await expect(page.locator("main section h2").first()).toBeVisible({ timeout: 15_000 });
  await childPress(page.getByRole("button", { name: "Orqaga" }));
  await childPress(page.getByRole("button", { name: "Orqaga" }));
  const map = page.locator(".fk-map");
  await expect(map.locator("[data-stop=now]")).toBeInViewport();
  await expect(map.locator(".fk-path-him .fk-mascot")).toBeInViewport();
  const y = async (stop: string) => (await map.locator(`[data-stop=${stop}]`).first().boundingBox())!.y;
  expect(await y("past")).toBeGreaterThan(await y("now"));
  expect(await y("far")).toBeLessThan(await y("now"));
  await expect(page.locator("main ~ div .fk-mascot:visible")).toHaveCount(0); // one Cloudy, not a second one in the corner
});

test("nothing on the path moves with reduced motion, or with 'Cloudy moves: Off'", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/path/ch_ali");
  await expect(page.locator(".fk-path-him .fk-mascot")).toBeVisible();
  expect(await moving(page, ".fk-journey")).toBeGreaterThan(0);
  await page.getByRole("button", { name: /Cloudy moves/ }).first().click();
  await expect.poll(() => moving(page, ".fk-journey")).toBe(0);
  await page.getByRole("button", { name: /Cloudy moves/ }).first().click();
  await expect.poll(() => moving(page, ".fk-journey")).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => moving(page, ".fk-journey")).toBe(0);
});
