import { expect, test, type Page } from "@playwright/test";
import { fmtPlanDay } from "../src/lib/format";
import { childPress, loginAs, setup } from "./helpers";

// B128 (founders' test, 29 Nov 2026): a plan day opens from its card, its exercises and games are ready to do there,
// and the ticks stay. The demo's Ali started his plan 3 days ago (seed.ts).

// setup() fixes the browser's clock at 29 Sep 2026, 10:00 in Tashkent.
const tashkent = (offsetDays = 0) => new Date(Date.UTC(2026, 8, 29 + offsetDays)).toISOString().slice(0, 10);
// B140: the small day card of the week list (today's card has its own "Start the day" link to the same day).
const dayLink = (page: Page, date: string) => page.locator(`[data-plan-day="${date}"] a`);
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
type Db = { roadmaps: { childId: string; exercisesAllowed: boolean; days: { exercises: unknown[]; games: unknown[] }[] }[] };
const changeAli = (page: Page, fn: string) =>
  page.evaluate((code) => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!) as Db;
    new Function("plan", code)(db.roadmaps.find((r) => r.childId === "ch_ali"));
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  }, fn);

// B217: the offer of the tour covered "Start the day" on a small phone until it was answered.
test("Cloudy's offer of the tour is never on the page of a day; it waits for the next page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await setup(page);
  await loginAs(page, "Parent");
  const offer = page.locator(".fk-bubble button");
  const day = `/parent/plan/ch_ali/${tashkent()}`;
  // Offered on the home page and not answered: it goes away on the day, also without a reload.
  await expect(offer).toHaveCount(2);
  await page.locator("[data-go='ch_ali'] a").click();
  await expect(page).toHaveURL(day);
  await expect(page.getByRole("button", { name: "Start the day" })).toBeVisible();
  await expect(offer).toHaveCount(0);
  // The day is the first page this phone opens: no offer there, then on the next page.
  await page.evaluate(() => localStorage.removeItem("fk-tour"));
  await page.goto(day);
  await expect(page.getByRole("button", { name: "Start the day" })).toBeVisible();
  await page.waitForTimeout(1500); // the offer comes after 0.9 s
  await expect(offer).toHaveCount(0);
  await page.goto("/parent/plan");
  await expect(offer).toHaveCount(2);
});

test("today's card opens the day; an exercise plays here and its tick stays after a reload", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/plan");
  const today = tashkent();
  const card = dayLink(page, today);
  await expect(card).toContainText(fmtPlanDay(today, "en")); // "Sunday, 29 November", never "M11 29, Sun"
  await expect(card).toContainText(/^\S[\s\S]*\d+ games? · \d+ exercises?$/); // B140: "2 games · 3 exercises"
  await expect(card).toContainText("Today");
  expect(await noSideways(page)).toBe(true);
  await card.click();
  await expect(page).toHaveURL(`/parent/plan/ch_ali/${today}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(fmtPlanDay(today, "en"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Today");
  await expect(page.getByText(/^Ali · About \d+ min in all$/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Start the day" })).toBeVisible();

  const video = page.locator("main video").first();
  await expect(page.locator("main li button").first()).toHaveAccessibleName(/^Play the video/);
  await expect(video).toBeHidden(); // never starts by itself: its picture and the play button first
  await expect(video).not.toHaveAttribute("src", /./);
  await page.getByRole("button", { name: "We did it" }).first().click();
  await expect(page.getByText("How did it go?").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue the day" })).toBeVisible(); // moves on to the next item
  await page.reload();
  await expect(page.getByText("How did it go?").first()).toBeVisible(); // kept (demo: this browser's database)
  expect(await noSideways(page)).toBe(true);
});

test("a planned game opens in child mode, comes back to the day and keeps its tick", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(150_000);
  await setup(page);
  await loginAs(page, "Parent");
  const today = tashkent();
  await page.goto("/parent/plan");
  // Today (plan day 3) gets a game that a test can play through quickly: "Find the same one" (a skill game).
  await changeAli(page, "plan.days[3].games = [{ kind: 'find_same', minutes: 5 }];");
  await page.goto(`/parent/plan/ch_ali/${today}`);
  const game = page.locator("main li[id^=game-]").first();
  await game.getByRole("button", { name: "Play" }).click();
  await expect(page).toHaveURL(/\/play/); // the address may lose its ?game=… to the shell's own move (live mode)
  // Ali's own screens are in Uzbek (his settings).
  await childPress(page.getByRole("button", { name: "Boshlash" }));
  // Straight into the planned game (no world map); play it to its end, trying each answer in turn.
  const done = page.getByRole("button", { name: "Kunga qaytish" }); // on the celebration screen
  for (let k = 0; k < 400 && !(await done.isVisible()); k++) {
    const targets = page.locator("main [data-fk-target]:not([disabled])");
    const n = await targets.count();
    if (n) await targets.nth(k % n).press("Enter").catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(done).toBeVisible();
  await childPress(page.getByRole("button", { name: "Kunga qaytish" }));
  await page.getByRole("button", { name: "2 soniya bosib turing" }).focus(); // the grown-ups' gate, as always
  await page.keyboard.down("Enter");
  await page.waitForTimeout(2200);
  await page.keyboard.up("Enter");
  const nums: Record<string, number> = { uch: 3, "toʻrt": 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, "toʻqqiz": 9 };
  const [, a, b] = (await page.getByRole("dialog").locator("p").first().innerText()).match(/^(\S+) qoʻshuv (\S+) necha/)!;
  await page.getByRole("button", { name: String(nums[a] + nums[b]), exact: true }).click();
  await expect(page).toHaveURL(`/parent/plan/ch_ali/${today}`);
  await expect(page.locator("main li[id=game-0]")).toContainText("Done");
  await page.reload();
  await expect(page.locator("main li[id=game-0]")).toContainText("Done");
});

/** The demo's sign-in buttons are in English; the parent's pages then switch language. */
async function parentIn(page: Page, lang: "uz" | "ru") {
  await setup(page);
  await loginAs(page, "Parent");
  await page.evaluate((l) => localStorage.setItem("fk_lang", JSON.stringify(l)), lang);
}

test("a day still to come can be opened and tried, but not ticked; dates in words in uz and ru", async ({ page }) => {
  await parentIn(page, "uz");
  const later = tashkent(2);
  await page.goto("/parent/plan");
  await expect(dayLink(page, later)).toContainText(fmtPlanDay(later, "uz")); // "1-oktabr, payshanba"
  await expect(dayLink(page, later)).toContainText(/\d+ ta oʻyin/);
  await dayLink(page, later).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(fmtPlanDay(later, "uz"));
  await expect(page.getByText(/^Bu kun hali kelmagan/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Bajardik" })).toHaveCount(0);
  await expect(page.locator("main li[id^=game-]").first().getByRole("button", { name: "Oʻynash" })).toBeVisible();

  await page.evaluate(() => localStorage.setItem("fk_lang", JSON.stringify("ru")));
  await page.goto("/parent/plan");
  await expect(dayLink(page, later)).toContainText(fmtPlanDay(later, "ru")); // «1 октября, четверг»
  await expect(dayLink(page, later)).toContainText(/\d+ (игр|игры|игра)/);
});

test("a day without exercises says why: a doctor's hold, or videos still being prepared", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  const today = tashkent();
  await page.goto("/parent/plan");
  await changeAli(page, "plan.exercisesAllowed = false; plan.days.forEach((d) => (d.exercises = []));");
  await page.goto(`/parent/plan/ch_ali/${today}`);
  await expect(page.getByText("Exercises are added once your doctor allows them.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Update answers" })).toBeVisible();
  await expect(page.getByText(/Exercise videos are being prepared/)).toHaveCount(0); // never both

  await changeAli(page, "plan.exercisesAllowed = true;");
  await page.reload();
  await expect(page.getByText("Exercise videos are being prepared. Videos checked by our specialist will appear here.")).toBeVisible();
  await expect(page.getByText("Exercises are added once your doctor allows them.")).toHaveCount(0);
});

test("B140: the plan page headline, today's tiles open their item on the day page, every game kind has a picture or the star", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  const today = tashkent();
  await page.goto("/parent/plan");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What shall we do at home today?");
  await expect(page.getByText(new RegExp(`^${fmtPlanDay(today, "en")} · Ali · about \\d+ min$`))).toBeVisible();
  const tiles = page.locator(`[data-day-tiles] a.fk-tile`);
  const n = await tiles.count();
  expect(n).toBeGreaterThan(1);
  for (let i = 0; i < n; i++) {
    const tile = tiles.nth(i);
    const kind = await tile.getAttribute("data-plan");
    await expect(tile).toContainText(kind === "game" ? "Game" : "Video exercise");
    await expect(tile).toContainText(/\d+ min$/);
    expect(await tile.getAttribute("href")).toMatch(new RegExp(`^/parent/plan/ch_ali/${today}#(game-\\d+|ex-.+)$`));
    if (kind === "game") await expect(tile.locator("[data-game-icon]")).toHaveCount(1);
  }
  // A tile opens its own item on the day page.
  const last = tiles.nth(n - 1);
  const anchor = (await last.getAttribute("href"))!.split("#")[1];
  await last.click();
  await expect(page).toHaveURL(`/parent/plan/ch_ali/${today}#${anchor}`);
  await expect(page.locator(`[id="${anchor}"]`)).toBeVisible();
  await expect(page.locator(`[id="${anchor}"]`)).toBeInViewport();
  // "Start the day" on today's card opens the day too.
  await page.goto("/parent/plan");
  await page.getByRole("link", { name: "Start the day" }).click();
  await expect(page).toHaveURL(`/parent/plan/ch_ali/${today}`);
  // An unknown game kind gets the neutral star; a known one its own picture.
  await changeAli(page, "plan.days[3].games = [{ kind: 'sort', minutes: 5 }, { kind: 'no_such_game', minutes: 5 }];");
  await page.goto("/parent/plan");
  await expect(page.locator("[data-day-tiles] [data-game-icon]")).toHaveCount(2);
  await expect(page.locator("[data-day-tiles] [data-game-icon=sort]")).toHaveCount(1);
  await expect(page.locator("[data-day-tiles] [data-game-icon=star]")).toHaveCount(1);
});

test("the plan and day pages fit a 360 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await parentIn(page, "uz");
  await page.goto("/parent/plan");
  await expect(page.getByRole("heading", { name: "Nega bunday reja" })).toBeVisible();
  expect(await noSideways(page)).toBe(true);
  const why = page.getByRole("heading", { name: "Nega bunday reja" }).first().locator("..");
  expect(await why.evaluate((el) => [...el.querySelectorAll("p")].every((p) => p.scrollWidth <= p.clientWidth + 1))).toBe(true);
  await page.goto(`/parent/plan/ch_ali/${tashkent()}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await noSideways(page)).toBe(true);
});

test("the buttons at the top of a child's game fit small phones, Pause too (B71)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_ali");
  await page.getByRole("button", { name: "Play now" }).click();
  await expect(page).toHaveURL(/\/play/);
  await page.goto("/play?game=find_same&day=1&i=0&date=2026-09-29");
  await childPress(page.getByRole("button", { name: "Boshlash" })); // Ali plays in Uzbek
  const top = page.locator("header button");
  await expect(top).toHaveCount(4); // Back, My Voice, full screen, Pause
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const b of await top.all()) {
      const box = (await b.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.width).toBeGreaterThanOrEqual(76);
    }
  }
});
