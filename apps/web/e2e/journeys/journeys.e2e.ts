import type { Page } from "@playwright/test";
import { fmtUzs, OFFER } from "../../src/content/offer";
import { inLang, Q_BY_ID } from "../../src/content/questionnaire";
import { SKILL_GAMES } from "../../src/content/skillGames";
import { fmtPlanDay } from "../../src/lib/format";
import type { Lang } from "../../src/lib/translate";
import { childPress, expect, look, T, test, visit } from "./guard";
import { answer, PLAIN, quickStart, SEIZURES } from "./quick";

// B130 (founders' test, 29 Nov 2026, spec 5): a parent uses every part of the site. Mock mode (the demo database in
// this browser). Each journey runs at 360 × 800 ("phone" project) and 1366 × 768 ("laptop"), in Uzbek; the sign-up
// journey also in Russian and English. The checks of guard.ts run all along.

/** The fixed clock of the demo data, and the site's language, before the first page. */
async function start(page: Page, lang: Lang = "uz") {
  await page.clock.setFixedTime(new Date("2026-09-29T10:00:00+05:00"));
  await page.addInitScript((l) => {
    if (!localStorage.getItem("fk_sample_videos")) localStorage.setItem("fk_sample_videos", "1"); // B236
    if (!localStorage.getItem("fk_lang")) localStorage.setItem("fk_lang", JSON.stringify(l));
  }, lang);
}

/** The demo parent (Ali with a plan, Madina without), signed in by the demo address, the site then in Uzbek. */
async function parent(page: Page) {
  await start(page, "en");
  await page.goto("/login?demo");
  await expect(page).toHaveURL(/\/parent/);
  await page.evaluate(() => localStorage.setItem("fk_lang", JSON.stringify("uz")));
}

/** Today in the demo data (the fixed clock) and a day so many days later. */
const day = (offset = 0) => new Date(Date.UTC(2026, 8, 29 + offset)).toISOString().slice(0, 10);

/** The touch check (B15) at a child's pace: eleven taps on the ball, then three holds; Save. */
async function touchCheck(page: Page, end = "check.save") {
  const ball = page.locator("[data-ball]");
  const centre = async () => {
    const b = (await ball.boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2] as const;
  };
  await page.getByRole("button", { name: T("check.start") }).click();
  for (let i = 0; i < 11; i++) {
    await page.waitForTimeout(400);
    const [x, y] = await centre();
    if (await page.locator("[data-ball]").count()) await page.mouse.click(x, y);
  }
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(500);
    const [x, y] = await centre();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(1500);
    await page.mouse.up();
  }
  await page.getByRole("button", { name: T(end) }).click();
}

/** The child's id in the demo database, by name. */
const childId = (page: Page, name: string) =>
  page.evaluate((n) => (JSON.parse(localStorage.getItem("fk_db_v1")!).children as { id: string; name: string }[]).find((c) => c.name === n)!.id, name);

/**
 * Plays a child-mode game to its end with presses, as a child who tries anything (a wrong answer never fails a
 * child): each press on a target picked at random, so pairs, mazes and pipes get solved too, not only a list.
 */
async function playToEnd(page: Page, done: ReturnType<Page["getByRole"]>, tries = 400) {
  let seed = 7;
  const rnd = (n: number) => ((seed = (seed * 16807) % 2147483647), seed % n);
  for (let k = 0; k < tries && !(await done.isVisible()); k++) {
    const targets = page.locator("main [data-fk-target]:not([disabled])");
    const n = await targets.count();
    if (n) await targets.nth(rnd(n)).press("Enter", { timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(done).toBeVisible();
}

/** Out of child mode the only way: the grown-ups' gate (hold 2 s, then the sum in words). */
async function gate(page: Page) {
  await page.getByRole("button", { name: T("play.gate.hold") }).focus();
  await page.keyboard.down("Enter");
  await page.waitForTimeout(2200);
  await page.keyboard.up("Enter");
  const nums: Record<string, number> = { uch: 3, "toʻrt": 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, "toʻqqiz": 9 };
  const [, a, b] = (await page.getByRole("dialog").locator("p").first().innerText()).match(/^(\S+) qoʻshuv (\S+) necha/)!;
  await page.getByRole("button", { name: String(nums[a] + nums[b]), exact: true }).click();
}

/** Email, the code shown on screen (no email is sent in the demo), Continue. */
async function emailCode(page: Page, email: string, lang: Lang) {
  await page.getByLabel(T("auth.phone.number", {}, lang), { exact: true }).fill(email);
  await page.getByRole("button", { name: T("auth.phone.send", {}, lang) }).click();
  const code = (await page.getByText(/\b\d{6}\b/).first().innerText()).match(/\b\d{6}\b/)![0];
  await page.getByLabel(T("auth.phone.code", {}, lang)).fill(code);
  await page.getByRole("button", { name: T("auth.phone.verify", {}, lang) }).click();
}

for (const lang of ["uz", "ru", "en"] as const)
  test(`1. landing, prices, sign-up with the consent tick, log out, log in (${lang})`, async ({ page }) => {
    await start(page, lang);
    await visit(page, `/${lang}`);
    await expect(page.getByText(T("offer.line", { days: OFFER.freeDays, price: fmtUzs(OFFER.priceUzs), months: OFFER.periodMonths }, lang)).first()).toBeVisible();
    // Prices: 299 000 so'm for 3 months, the only price of Pro (TASKS.md Q18); no monthly price.
    await visit(page, `/${lang}/pricing`);
    const main = page.locator("main");
    await expect(main.getByText(fmtUzs(OFFER.priceUzs), { exact: true })).toHaveCount(2); // the offer and the Pro card
    await expect(main.getByText(T("offer.line", { days: OFFER.freeDays, price: fmtUzs(OFFER.priceUzs), months: OFFER.periodMonths }, lang))).toBeVisible();
    await expect(main.getByText(T("mkt.pricing.perPeriod", { months: OFFER.periodMonths }, lang), { exact: true })).toBeVisible();
    await expect(main.getByText(/49\s?000/)).toHaveCount(0);

    // Sign up from the landing page's button.
    await visit(page, `/${lang}`);
    await page.getByRole("link", { name: T("mkt.pricing.free.cta", {}, lang), exact: true }).first().click();
    await expect(page).toHaveURL(/\/signup/);
    const email = `j1.${lang}.${Date.now()}@example.com`;
    await emailCode(page, email, lang);
    await page.getByLabel(T("auth.details.region", {}, lang)).selectOption("tashkent_city");
    await page.getByLabel(T("auth.details.district", {}, lang)).selectOption("Yunusobod");
    await page.getByRole("button", { name: T("auth.details.submit", {}, lang) }).click();
    await expect(page.getByText(T("auth.details.mustConsent", {}, lang))).toBeVisible(); // the tick is needed
    await page.getByText(T("auth.details.consent", {}, lang)).click();
    await page.getByRole("button", { name: T("auth.details.submit", {}, lang) }).click();
    await expect(page).toHaveURL(/\/parent$/); // B147: the welcome screen after sign-up
    await look(page);

    // Log out, and back in with the same email: straight to the parent's home.
    await page.getByRole("button", { name: T("nav.logout", {}, lang) }).first().click();
    await expect(page).not.toHaveURL(/\/parent/);
    await visit(page, "/login");
    await emailCode(page, email, lang);
    await expect(page).toHaveURL(/\/parent/);
    await look(page);
  });

test("2. a new child: the quick questions to the end, the touch check, Save, a plan with today's games", async ({ page }) => {
  test.setTimeout(150_000);
  await parent(page);
  await visit(page, "/parent");
  // The quick start (B103) of the questionnaire new families get (this build's default is the older P1-P41 set).
  await visit(page, "/parent/children/new?quick=1&q=2026-10-16");
  await quickStart(page, PLAIN);
  await look(page);
  await page.getByRole("link", { name: T("intake.ready.open") }).click();
  const id = await childId(page, "Laylo");
  // B233: "Start the day": the exercises one by one, then the touch check once, then the phone goes to the child.
  await expect(page).toHaveURL(`/parent/day/${id}`);
  await look(page);
  const skip = page.getByRole("button", { name: T("day.step.skip") });
  const start = page.getByRole("button", { name: T("check.start") });
  for (let k = 0; k < 8 && !(await start.isVisible()); k++) {
    await expect(skip.or(start).first()).toBeVisible();
    if (await skip.isVisible()) await skip.click();
    await page.waitForTimeout(400);
  }
  await expect(page).toHaveURL(new RegExp(`/play/check\\?child=${id}&day=1`));
  await touchCheck(page, "play.next");
  await expect(page).toHaveURL(`/parent/day/${id}`);
  await expect(page.getByRole("heading", { name: T("day.games", { name: "Laylo" }) })).toBeVisible();
  await look(page);
  await visit(page, "/parent/plan");
  await look(page);
  // Today's card has games.
  // B140: today's card has a tile per item, each a link into today's day page.
  // The plan page shows every child's today card; pick Laylo's.
  await expect(page.locator(`[data-plan-day="${day()}"]`).filter({ has: page.locator(`a[href^="/parent/plan/${id}/${day()}"]`) })).toBeVisible();
  const tiles = page.locator(`[data-day-tiles] a[data-plan=game][href^="/parent/plan/${id}/${day()}#"]`);
  expect(await tiles.count()).toBeGreaterThan(0);
});

test("3. the plan: four week tabs, every day of week 1 opens, a game played to its end keeps its tick", async ({ page }) => {
  test.setTimeout(180_000);
  await parent(page);
  await visit(page, "/parent/plan");
  // Ali's plan started 3 days ago (seed.ts). All four weeks (the demo family is on Pro's trial).
  for (const n of [1, 2, 3, 4]) {
    await page.getByRole("button", { name: T("plan.week", { n }) }).first().click();
    await look(page, `week ${n}`);
  }
  await page.getByRole("button", { name: T("plan.week", { n: 1 }) }).first().click();
  for (let d = -3; d <= 3; d++) {
    const date = day(d);
    await page.locator(`[data-plan-day="${date}"] a`).click(); // B140: the day's small card (today's card links there too)
    await expect(page).toHaveURL(`/parent/plan/ch_ali/${date}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(fmtPlanDay(date, "uz"));
    await look(page, date);
    await page.getByRole("link", { name: T("day.back") }).click();
    await expect(page).toHaveURL(/\/parent\/plan(#plan-ch_ali)?$/);
  }

  // Today's game played to its end ("Find the same one": a skill game a test can finish quickly).
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    db.roadmaps.find((r: { childId: string }) => r.childId === "ch_ali").days[3].games = [{ kind: "find_same", minutes: 5 }];
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  });
  await visit(page, `/parent/plan/ch_ali/${day()}`);
  await page.locator("main li[id=game-0]").getByRole("button", { name: T("parent.home.play") }).click();
  await expect(page).toHaveURL(/\/play/);
  await childPress(page.getByRole("button", { name: T("play.start") }));
  await playToEnd(page, page.getByRole("button", { name: T("play.backToDay") }));
  await look(page, "the game's end");
  await childPress(page.getByRole("button", { name: T("play.backToDay") }));
  await gate(page);
  await expect(page).toHaveURL(`/parent/plan/ch_ali/${day()}`);
  const game = page.locator("main li[id=game-0]");
  await expect(game).toContainText(T("today.isDone"));
  await page.reload();
  await expect(game).toContainText(T("today.isDone"));
  await look(page);
});

type Db = {
  children: { id: string; name: string }[];
  roadmaps: { childId: string; exercisesAllowed: boolean; days: { exercises: unknown[]; games: unknown[] }[] }[];
};
const demoDb = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("fk_db_v1")!) as Db);

test("4. a day with exercises: the approved video plays on the day page and We did it ticks it", async ({ page }) => {
  await parent(page);
  // Ali has no safety answers; his exercises have approved (demo placeholder) videos.
  await visit(page, `/parent/plan/ch_ali/${day()}`);
  const video = page.locator("main video").first();
  await expect(video).toBeHidden(); // its picture and the play button first: nothing starts by itself
  await expect(video).not.toHaveAttribute("src", /./);
  await page.locator("main li button").first().click();
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0); // it plays
  await page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen() : undefined)); // back to the day
  const didIt = page.getByRole("button", { name: T("day.didIt") });
  const before = await didIt.count();
  await didIt.first().click();
  await expect(page.getByText(T("today.howWasIt")).first()).toBeVisible();
  await expect(didIt).toHaveCount(before - 1);
  await page.reload();
  await expect(page.getByText(T("today.howWasIt")).first()).toBeVisible(); // kept
  await look(page);
});

test("5. a safety answer: no exercise in the plan (the data), and the day says why", async ({ page }) => {
  test.setTimeout(120_000);
  await parent(page);
  await visit(page, "/parent/children/new?quick=1&q=2026-10-16");
  await quickStart(page, SEIZURES); // seizures that still happen: a doctor's hold
  const id = await childId(page, "Bobur");
  const plan = (await demoDb(page)).roadmaps.find((r) => r.childId === id)!;
  expect(plan.exercisesAllowed).toBe(false);
  expect(plan.days.flatMap((d) => d.exercises)).toEqual([]);
  expect(plan.days.flatMap((d) => d.games).length).toBeGreaterThan(0);
  await visit(page, `/parent/plan/${id}/${day()}`);
  await expect(page.getByText(T("day.why.safety"))).toBeVisible();
  await expect(page.getByRole("button", { name: T("day.why.update") })).toBeVisible();
  await expect(page.getByText(T("day.why.videos"))).toHaveCount(0);
  await expect(page.getByRole("button", { name: T("day.didIt") })).toHaveCount(0);
});

test("6. Mashqlar: the cards for each kind of child; only approved ones, and they play", async ({ page }) => {
  await parent(page);
  await visit(page, "/parent/exercises");
  const main = page.locator("main").last();
  const cards = main.locator("li.fk-card");
  const all = await cards.count();
  expect(all).toBeGreaterThan(10);
  // Ali (a plan with exercises): his first, an approved one plays; the ones waiting for the physiotherapist are not
  // listed (B146).
  await expect(cards.first()).toContainText(T("exercises.inPlan"));
  await expect(cards.filter({ hasText: T("exercises.waiting") })).toHaveCount(0);
  // B146: play asks for full screen and does not wait for the answer, so the video can be there before the full screen
  // is. Keep the answer: "in", or "refused" where the browser does not allow it.
  await page.evaluate(() => {
    const ask = Element.prototype.requestFullscreen as typeof Element.prototype.requestFullscreen | undefined;
    document.body.dataset.fullscreen = ask ? "" : "refused";
    if (!ask) return;
    Element.prototype.requestFullscreen = function (options) {
      const asked = ask.call(this, options);
      asked.then(
        () => (document.body.dataset.fullscreen = "in"),
        () => (document.body.dataset.fullscreen = "refused"),
      );
      return asked;
    };
  });
  await cards.first().getByRole("button", { name: /./ }).first().click();
  await expect(cards.first().locator("video")).toHaveAttribute("src", /placeholder-videos/);
  await expect(page.locator("body")).toHaveAttribute("data-fullscreen", /^(in|refused)$/);
  await page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen() : undefined));
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true); // the page is free again
  // Madina (no plan yet): the same library.
  await page.getByRole("radio", { name: "Madina" }).click();
  await expect(cards).toHaveCount(all);
  await expect(main.getByText(T("exercises.inPlan"))).toHaveCount(0);
  await look(page);
  // A child under a doctor's hold: one line at the top, the cards stay.
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    db.roadmaps.find((r: { childId: string }) => r.childId === "ch_ali").exercisesAllowed = false;
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  });
  await page.reload();
  await expect(main.getByRole("note")).toHaveText(T("day.why.safety"));
  await expect(cards).toHaveCount(all);
  await look(page);
});

test("7a. the Games page offers every game, each opening in the game player", async ({ page }) => {
  await parent(page);
  await visit(page, "/parent/games");
  const tries = page.locator("main").last().locator('a[href^="/demo/games?game="]');
  await expect(tries).toHaveCount(SKILL_GAMES.length);
  const kinds = await tries.evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).searchParams.get("game")));
  expect(new Set(kinds)).toEqual(new Set(SKILL_GAMES.map((g) => g.kind)));
  await tries.first().click();
  await expect(page).toHaveURL(/\/demo\/games\?game=/);
  await look(page);
});

// Step 1 of every game, finished with taps (child-mode presses), Find Cloudy and Grow Cloudy among them.
for (const g of SKILL_GAMES)
  test(`7b. /demo/games: ${g.kind}, step 1 to its end with taps`, async ({ page }) => {
    test.setTimeout(150_000);
    await start(page, "uz");
    await visit(page, `/demo/games?game=${g.kind}&step=1`);
    await playToEnd(page, page.getByRole("heading", { name: T("skill.demo.finished") }), 450);
    await look(page);
  });

test("8. the child page: every tab opens, also for a child with no tries yet", async ({ page }) => {
  await parent(page);
  for (const id of ["ch_ali", "ch_madina"]) {
    await visit(page, `/parent/child/${id}`);
    const tabs = page.getByRole("tab");
    const n = await tabs.count();
    expect(n).toBeGreaterThan(2);
    for (let i = 0; i < n; i++) {
      await tabs.nth(i).click();
      await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel")).toBeVisible();
      await look(page, `${id} tab ${i}`);
    }
  }
});

test("9. the More menu opens every page; Account's colour, style and Cloudy switches are remembered", async ({ page }) => {
  await parent(page);
  for (const [href, key] of [
    ["/parent/week", "parent.nav.week"],
    ["/parent/plan", "nav.plan"],
    ["/parent/games", "parent.nav.games"],
    ["/parent/exercises", "nav.exercises"],
    ["/parent/reports", "parent.nav.reports"],
    ["/parent/help", "parent.nav.help"],
    ["/parent/kit", "parent.nav.kit"],
    ["/parent/assistant", "parent.nav.assistant"],
    ["/parent/billing", "parent.nav.billing"],
    ["/parent/account", "parent.nav.account"],
  ]) {
    await visit(page, "/parent/more");
    const item = page.locator("main").last().locator(`a[href="${href}"]`);
    await expect(item).toContainText(T(key));
    await item.click();
    await expect(page).toHaveURL(href);
    await expect(page.locator("h1").first()).toBeVisible();
    await look(page, href);
  }
  const html = page.locator("html");
  await page.getByRole("button", { name: T("look.scheme.mint") }).click();
  await page.getByRole("button", { name: T("look.sharp"), exact: true }).click();
  const moves = page.locator("main").last().getByRole("button", { name: new RegExp(T("cloudy.moves")) });
  await expect(moves).toHaveAttribute("aria-pressed", "true");
  await moves.click();
  await expect(moves).toHaveAttribute("aria-pressed", "false");
  await expect(html).toHaveAttribute("data-scheme", "mint");
  await expect(html).toHaveAttribute("data-style", "sharp");
  await page.reload();
  await expect(html).toHaveAttribute("data-scheme", "mint");
  await expect(html).toHaveAttribute("data-style", "sharp");
  await expect(moves).toHaveAttribute("aria-pressed", "false");
  await look(page);
});

test("10. two children: Plan, Mashqlar and Games show the child picked", async ({ page }) => {
  await parent(page);
  // Plan: each child's own section and day cards.
  await visit(page, "/parent/plan");
  await expect(page.locator(`a[href^="/parent/plan/ch_ali/"]`).first()).toBeVisible();
  await expect(page.locator(`a[href^="/parent/plan/ch_madina/"]`)).toHaveCount(0); // Madina has no plan yet
  // Mashqlar: Ali's plan tags, none for Madina.
  await visit(page, "/parent/exercises");
  const main = page.locator("main").last();
  await expect(main.getByText(T("exercises.inPlan")).first()).toBeVisible();
  await page.getByRole("radio", { name: "Madina" }).click();
  await expect(main.getByText(T("exercises.inPlan"))).toHaveCount(0);
  await page.getByRole("radio", { name: "Ali" }).click();
  await expect(main.getByText(T("exercises.inPlan")).first()).toBeVisible();
  // Games: the games of the picked child's plan.
  await visit(page, "/parent/games");
  await page.locator("main").last().getByRole("button", { name: T("parent.games.child") }).click();
  await expect(page.getByRole("heading", { name: T("parent.games.forChild", { name: "Ali" }) })).toBeVisible();
  await page.getByRole("radio", { name: "Madina" }).click();
  await expect(page.getByRole("heading", { name: T("parent.games.forChild", { name: "Ali" }) })).toHaveCount(0);
  await look(page);
});

test("11. weak internet: offline in the questions and in a game, nothing lost, saved when back", async ({ page, context }) => {
  test.setTimeout(150_000);
  await parent(page);
  // In the questions: the answer stays on the phone, Next waits, and it is saved when the connection returns.
  await visit(page, "/parent/children/new?quick=1&q=2026-10-16");
  await quickStart(page, { ...PLAIN, A1: "Zarina" }, "uz", "B6"); // the child is made; the seizures question is next
  const id = await childId(page, "Zarina");
  const savedB6 = () =>
    page.evaluate((kid) => (JSON.parse(localStorage.getItem("fk_db_v1")!).intakeAnswers as { childId: string; questionId: string }[]).some((a) => a.childId === kid && a.questionId === "B6"), id);
  await context.setOffline(true);
  await expect(page.getByText(T("net.offline")).first()).toBeVisible();
  await answer(page, Q_BY_ID.B6, "no", "uz");
  await page.getByRole("button", { name: T("intake.next"), exact: true }).click();
  await page.waitForTimeout(500);
  await expect(page.getByText(inLang(Q_BY_ID.B6.text, "uz"))).toBeVisible(); // Next waits
  expect(await savedB6()).toBe(false);
  const draft = await page.evaluate((kid) => JSON.parse(localStorage.getItem(`fk-q-draft:${kid}`) ?? "{}"), id);
  expect(draft.B6).toBe("no"); // ... but kept on the phone
  await context.setOffline(false);
  await expect(page.getByText(T("net.online")).first()).toBeVisible();
  await expect.poll(savedB6).toBe(true);
  await page.reload(); // nothing lost: the quick start goes on after the answered question
  await expect(page.locator("main form").last()).not.toContainText(inLang(Q_BY_ID.B6.text, "uz"));
  // In a game (child mode): the connection drops after the start; the game goes on to its end, and its tries and the
  // day's tick are there when the connection is back.
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    db.roadmaps.find((r: { childId: string }) => r.childId === "ch_ali").days[3].games = [{ kind: "find_same", minutes: 5 }];
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
    localStorage.setItem("fk-tour", "1"); // Cloudy's tour is answered: on a slow computer its bubble covers Play (B217)
  });
  const tries = () => page.evaluate(() => (JSON.parse(localStorage.getItem("fk_db_v1")!).tries as { childId: string }[]).filter((t) => t.childId === "ch_ali").length);
  const before = await tries();
  await visit(page, `/parent/plan/ch_ali/${day()}`);
  await page.locator("main li[id=game-0]").getByRole("button", { name: T("parent.home.play") }).click();
  await childPress(page.getByRole("button", { name: T("play.start") }));
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await playToEnd(page, page.getByRole("button", { name: T("play.backToDay") }));
  await context.setOffline(false);
  await childPress(page.getByRole("button", { name: T("play.backToDay") }));
  await gate(page);
  await expect(page.locator("main li[id=game-0]")).toContainText(T("today.isDone"));
  expect(await tries()).toBeGreaterThan(before);
  await look(page);
});
