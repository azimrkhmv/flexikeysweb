import { expect, test, type Page } from "@playwright/test";
import { childPress, expectNoA11yIssues, loginAs, setup } from "./helpers";

// B233 (28 Dec 2026): one big button. "Start the day" leads through the exercises, the touch check once, and the games
// one after another to "That's it for today"; on the first day a starting test finds the child's level. B234: the app.

type Db = {
  roadmaps: { childId: string; days: { exercises: { videoId: string }[]; games: { kind: string; minutes: number }[] }[] }[];
  tries: { childId: string; tier: number; step: number; outcome: string }[];
  skills?: { childId: string; area: string; n: number }[];
};
const change = (page: Page, code: string) =>
  page.evaluate((c) => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!) as Db;
    new Function("db", "ali", c)(db, db.roadmaps.find((r) => r.childId === "ch_ali"));
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  }, code);
const read = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("fk_db_v1")!) as Db);
const over = (page: Page) => page.getByRole("heading", { name: "Bugunga shu!" }); // Ali plays in Uzbek

/**
 * Presses the answers in turn, as a child who tries everything, until `until` shows. Of these quick presses only every
 * second or third counts (the 600 ms pause against tremor), so the turn moves on by one more each time round: in a plain
 * `k % n` the one that counts can be "listen again" for ever.
 */
async function playOn(page: Page, until: () => Promise<boolean>) {
  for (let k = 0; k < 500 && !(await until()); k++) {
    const targets = page.locator("main [data-fk-target]:not([disabled])");
    const n = await targets.count();
    if (n) await targets.nth((k + Math.floor(k / 5)) % n).press("Enter", { timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(220);
  }
}
/** From the home page through the exercises to "Now Ali plays". */
async function toTheGames(page: Page) {
  // B256: on the way to the touch check the page said "Not found" for a moment. So every change of the page is looked at.
  await page.evaluate(() => {
    const look = () => document.body.innerText.includes("Not found") && document.body.setAttribute("data-lost", "");
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true });
  });
  await page.locator("[data-go='ch_ali']").getByRole("link", { name: "Start the day" }).click();
  await expect(page).toHaveURL("/parent/day/ch_ali");
  await expect(page.getByRole("navigation")).toHaveCount(0); // no menu, one thing at a time
  await expect(page.getByText(/^Exercise 1 of \d/)).toBeVisible();
  await expectNoA11yIssues(page, "an exercise of the day");
  await page.getByRole("button", { name: "We did it" }).click();
  await page.getByRole("button", { name: "Easy" }).click();
  const skip = page.getByRole("button", { name: "Not today" });
  const check = page.locator("a[href='/parent/day/ch_ali']"); // the touch check's way out
  const phone = page.getByRole("heading", { name: "Now Ali plays" });
  for (let k = 0; k < 8 && !(await phone.isVisible()); k++) {
    await expect(skip.or(check).or(phone).first()).toBeVisible();
    if (await skip.isVisible()) await skip.click();
    else if (await check.isVisible()) await check.click();
    await page.waitForTimeout(400);
  }
  await expect(phone).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-lost");
  await expectNoA11yIssues(page, "give the phone");
}

test("the first day: one button, exercises, the starting test, and that's it for today", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 360, height: 800 });
  await setup(page);
  await loginAs(page, "Parent");
  await change(page, "db.tries = []; db.skills = []; db.skillSnapshots = []; db.areaTiers = [];"); // a child nobody knows yet
  await page.goto("/parent");
  await expect(page.locator("main [data-go]")).toHaveCount(1);
  await toTheGames(page);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page).toHaveURL(/\/play/);
  // No other press: the greeting, then the test begins by itself.
  await expect(page.locator("[data-start-test=attention] section h2").first()).toBeVisible({ timeout: 15_000 });
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*\/\s*\d|%/); // no score
  const areas = new Set<string | null>();
  await playOn(page, async () => {
    const test = page.locator("[data-start-test]");
    if (await test.count()) areas.add(await test.getAttribute("data-start-test", { timeout: 1000 }).catch(() => "attention"));
    return over(page).isVisible();
  });
  await expect(over(page)).toBeVisible();
  expect([...areas]).toEqual(["attention", "memory", "numeracy", "reasoning", "literacy", "flexibility"]);
  await expect(page.locator("main [data-fk-target]")).toHaveCount(1); // one button: home
  const db = await read(page);
  const levels = db.skills!.filter((s) => s.childId === "ch_ali" && areas.has(s.area));
  expect(levels.map((s) => s.n > 0)).toEqual([...areas].map(() => true)); // every area has a level now
  expect(new Set(db.tries.map((t) => `${t.tier}.${t.step}`)).size).toBeGreaterThan(2); // the questions moved up and down
  // After a reload nothing is played again.
  await page.reload();
  await childPress(page.getByRole("button", { name: "Boshlash" }));
  await expect(over(page)).toBeVisible({ timeout: 15_000 });
  // B235: the button goes home at once, without the grown-ups' question.
  await childPress(page.getByRole("button", { name: "Bosh sahifaga oʻtish" }));
  await expect(page).toHaveURL("/parent");
});

test("a later day: the games follow one another with one button between them", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(240_000);
  await setup(page);
  await loginAs(page, "Parent");
  await change(page, "ali.days[3].games = [{ kind: 'find_same', minutes: 5 }, { kind: 'odd_one_out', minutes: 5 }];");
  await page.goto("/parent");
  await toTheGames(page);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page).toHaveURL(/\/play/);
  const next = page.locator("main").getByRole("button", { name: "Keyingi" });
  const between = async () => (await next.isVisible()) && (await page.getByRole("heading", { name: /^(Zoʻr|Ajoyib|Barakalla)/ }).isVisible());
  // The starting test may still have areas to ask (fewer than three: the games follow it); all ends the same way.
  await playOn(page, async () => (await over(page).isVisible()) || (await between()));
  await playOn(page, () => over(page).isVisible());
  await expect(over(page)).toBeVisible();
  await expect(page).toHaveURL("/parent", { timeout: 25_000 }); // B235: nobody pressed: home by itself
});

// B248: on a low phone the feedback tab lay on the end of the button. B257: in a small window of another shape (half a
// screen, a pane beside a chat: 493 x 537) the button was under the menu. Every kind of home page, with long names too.
const HOMES: Record<string, string> = {
  "one child": "db.children = db.children.filter((c) => c.id === 'ch_ali');",
  "the plan's last day": "ali.days = ali.days.slice(0, 4);", // no islands of the next days
  "long names": "db.users.find((u) => u.role === 'parent').name = 'Muhammadjonbek'; db.videos.find((v) => v.id === ali.days[3].exercises[0].videoId).title.ru = 'Открываем и закрываем ладонь';",
  "no child": "db.children = [];",
};
test("in a small window of any shape the big button is whole and nothing lies on it (B248, B257)", async ({ page }) => {
  test.setTimeout(90_000);
  await setup(page);
  await loginAs(page, "Parent");
  await page.evaluate(() => localStorage.setItem("fk_lang", JSON.stringify("ru"))); // the longest words
  const seed = await page.evaluate(() => localStorage.getItem("fk_db_v1")!);
  for (const [home, code] of Object.entries(HOMES)) {
    await page.evaluate((raw) => localStorage.setItem("fk_db_v1", raw), seed);
    await change(page, code);
    await page.goto("/parent");
    const button = page.locator("main").locator(".fk-pill, .fk-btn").first();
    for (const [width, height] of [[360, 640], [390, 664], [360, 780], [320, 570], [360, 480], [493, 537], [640, 580], [600, 700], [500, 770], [960, 540]]) {
      await page.setViewportSize({ width, height });
      const where = `${home}, ${width} x ${height}`;
      await expect(button, where).toBeInViewport({ ratio: 1 });
      // Asked of the browser: what would a finger touch here?
      const free = () =>
        button.evaluate((e) => {
          const at = e.getBoundingClientRect();
          const spots = [[0.02, 0.5], [0.1, 0.2], [0.9, 0.2], [0.5, 0.5], [0.1, 0.8], [0.9, 0.8], [0.98, 0.5]];
          return spots.filter(([x, y]) => !e.contains(document.elementFromPoint(at.left + at.width * x, at.top + at.height * y))).length;
        });
      await expect.poll(free, where).toBe(0);
      if (width >= 768 || home === "no child" || home === "long names") continue;
      // And Cloudy is seen: the card stands before his island, not before him.
      const hidden = await page.evaluate(() => {
        const [him, card] = [".fk-isle-him", ".fk-isle-sheet"].map((s) => document.querySelector(`main ${s}`)!.getBoundingClientRect());
        return (him.bottom - card.top) / him.height;
      });
      expect(hidden, `${where}: how much of Cloudy is behind the card`).toBeLessThan(0.25);
      // Pressed, he says what he is now: above the card, not behind its edge.
      await page.locator("main .fk-isle-tap").first().click();
      const word = page.locator("main .fk-isle-say").first();
      await expect(word, where).not.toBeEmpty();
      await expect.poll(async () => (await word.boundingBox())!.y + (await word.boundingBox())!.height - (await page.locator("main .fk-isle-sheet").first().boundingBox())!.y, `${where}: his word and the card`).toBeLessThanOrEqual(0);
    }
  }
});

// Bekzod, 29 Dec 2026: "i don't like how i have to scroll by quite a bit to get the whole picture". His window: 1263 x 580
// (a 1920 x 1080 screen at 150 %, less the browser's own bars).
const FAMILIES: Record<string, string> = {
  "no child": "db.children = [];",
  "one child": "db.children = db.children.filter((c) => c.id === 'ch_ali');",
  "a child without a plan": "db.children = db.children.filter((c) => c.id !== 'ch_ali');",
  "two children": "",
  "two plans": "db.children = db.children.filter((c) => c.id === 'ch_ali'); db.children.push({ ...db.children[0], id: 'ch_3', name: 'Zuhra' }); db.roadmaps.push({ ...ali, id: 'r3', childId: 'ch_3' });",
};
for (const lang of ["en", "ru", "uz"]) test(`on a wide screen the whole home page fits the window (B250, ${lang})`, { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(90_000);
  await setup(page);
  await loginAs(page, "Parent");
  const seed = await page.evaluate(() => localStorage.getItem("fk_db_v1")!);
  for (const [family, code] of Object.entries(FAMILIES)) {
    await page.evaluate((raw) => localStorage.setItem("fk_db_v1", raw), seed);
    await change(page, code);
    await page.evaluate((l) => localStorage.setItem("fk_lang", JSON.stringify(l)), lang);
    await page.setViewportSize({ width: 1263, height: 580 });
    await page.goto("/parent");
    const button = page.locator("main").locator(".fk-pill, .fk-btn").first();
    await expect(button).toBeInViewport({ ratio: 1 });
    for (const [width, height] of [[1263, 580], [1024, 768], [1366, 625], [1536, 730], [1920, 950]]) {
      await page.setViewportSize({ width, height });
      const where = `${family}, ${width} x ${height}`;
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight), where).toBeLessThanOrEqual(0);
      await expect(button, where).toBeInViewport({ ratio: 1 });
    }
  }
});

test("the next page, the day's exercise, fits a low, wide window too: the picture leaves room for the button (B250)", { tag: "@desktop" }, async ({ page }) => {
  await page.setViewportSize({ width: 1263, height: 580 });
  await setup(page);
  await loginAs(page, "Parent");
  for (const [lang, didIt] of [["en", "We did it"], ["ru", "Сделали"], ["uz", "Bajardik"]]) {
    await page.evaluate((l) => localStorage.setItem("fk_lang", JSON.stringify(l)), lang);
    await page.goto("/parent/day/ch_ali");
    await expect(page.getByRole("button", { name: didIt })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), lang).toBeLessThanOrEqual(0);
  }
});

// B258 (Bekzod, 30 Dec 2026): "there shouldn't be two identical Cloudys on one page".
const ZUHRA = "const kid = db.children.find((c) => c.id === 'ch_ali'); db.children.push({ ...kid, id: 'ch_3', name: 'Zuhra' }); db.roadmaps.push({ ...ali, id: 'r3', childId: 'ch_3' });";
const ALI_DONE = "ali.days[3].exercises.forEach((e) => db.tasksDone.push({ roadmapId: ali.id, childId: 'ch_ali', day: 3, videoId: e.videoId, at: new Date().toISOString() })); ali.days[3].games.forEach((g, index) => (db.gamesDone ??= []).push({ roadmapId: ali.id, childId: 'ch_ali', day: 3, index, at: new Date().toISOString() }));";

test("one Cloudy: another child's plan is a line that opens it, a child without a plan is an invitation (B258)", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await change(page, ZUHRA);
  await page.goto("/parent");
  const cloudy = page.locator("main .fk-isle-tap");
  await expect(cloudy).toHaveCount(1);
  await expect(page.locator("main .fk-pill, main .fk-btn")).toHaveCount(1); // one big button
  await expect(page.locator("main [data-go='ch_ali']")).toHaveCount(1);
  const invite = page.locator("[data-kid='ch_madina'][data-invite]");
  await expect(invite.getByRole("link", { name: "Finish the questions" })).toHaveAttribute("href", "/parent/children/new?child=ch_madina");
  await expectNoA11yIssues(page, "home with three children");
  await page.locator("button[data-kid='ch_3']").press("Enter");
  await expect(page.locator("main [data-go='ch_3']")).toHaveCount(1);
  await expect(page.locator("button[data-kid='ch_ali']")).toBeVisible();
  await expect(cloudy).toHaveCount(1);
  await expect(page.locator("#go-ch_3")).toBeFocused();
});

test("today's tasks are done: the next child comes first, then the invitation has the big button (B258)", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await change(page, ALI_DONE);
  await page.goto("/parent");
  await expect(page.locator("main [data-over]")).toBeVisible();
  await expect(page.locator("[data-kid='ch_madina'] a.fk-btn")).toHaveText("Finish the questions");
  await change(page, ZUHRA);
  await page.goto("/parent");
  await expect(page.locator("main [data-go='ch_3']")).toHaveCount(1);
  await expect(page.locator("[data-kid='ch_madina'] a.fk-btn")).toHaveCount(0);
});

test("four children: nothing hides anything else (B250, B258)", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await change(page, ZUHRA + "db.children.push({ ...kid, id: 'ch_4', name: 'Umar' });");
  await page.setViewportSize({ width: 1263, height: 580 });
  await page.goto("/parent");
  const cards = page.locator("main .fk-isle-sheet, main [data-kid]");
  await expect(cards).toHaveCount(4);
  const at = await cards.evaluateAll((l) => l.map((e) => e.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })));
  for (let i = 1; i < at.length; i++) expect(at[i].top).toBeGreaterThanOrEqual(at[i - 1].bottom);
});

test("the landing page's first screen is whole on a wide screen (B250)", { tag: "@desktop" }, async ({ page }) => {
  await page.setViewportSize({ width: 1263, height: 580 });
  for (const lang of ["en", "ru", "uz"]) {
    await page.goto(`/${lang}`);
    for (const part of [".fk-hero-copy", ".fk-hero-scene"]) await expect(page.locator(part), `${lang} ${part}`).toBeInViewport({ ratio: 1 });
  }
});

test("only exercises with a real video are offered", async ({ page }) => {
  await setup(page);
  await page.addInitScript(() => localStorage.setItem("fk_sample_videos", "0")); // as families see it
  await loginAs(page, "Parent");
  await page.goto("/parent/exercises");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("main video")).toHaveCount(0);
  await page.goto("/parent");
  await page.locator("[data-go='ch_ali']").getByRole("link", { name: "Start the day" }).click();
  await expect(page).toHaveURL(/\/play\/check/); // no exercise: straight to the touch check, then the games
  await page.locator("a[href='/parent/day/ch_ali']").click();
  await expect(page.getByRole("heading", { name: "Now Ali plays" })).toBeVisible();
  // One exercise gets a real video: it is offered, alone.
  await change(page, "const v = db.videos.find((x) => x.id === ali.days[3].exercises[0].videoId); for (const k in v.versions) v.versions[k].url = '/real.mp4';");
  await page.goto("/parent/day/ch_ali");
  await expect(page.getByText("Exercise 1 of 1")).toBeVisible();
});

test("a child without a plan: the one button finishes the questions", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await change(page, "db.roadmaps = db.roadmaps.filter((r) => r.childId !== 'ch_ali');");
  await page.goto("/parent");
  await expect(page.locator("[data-no-day='ch_ali'] a")).toHaveCount(1);
  await page.goto("/parent/day/ch_ali"); // nothing to do there: home again
  await expect(page).toHaveURL("/parent");
});

test("Download the app: on the landing page and behind More, not on an iPhone", async ({ page, browser }) => {
  await setup(page);
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "Download the app" })).toHaveAttribute("href", "/download/FlexiKeys.apk");
  await loginAs(page, "Parent");
  await page.goto("/parent/more");
  await expect(page.getByRole("link", { name: "Download the app" })).toBeVisible();
  const iphone = await browser.newContext({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1" });
  const p = await iphone.newPage();
  await p.goto("/en");
  await expect(p.locator("h1")).toBeVisible();
  await expect(p.locator("[data-download-app]")).toHaveCount(0);
  await iphone.close();
});
