import { expect, test, type Page } from "@playwright/test";
import { SKILL_GAMES } from "../src/content/skillGames";
import { T } from "./journeys/guard";
import { childPress, loginAs, setup } from "./helpers";

// B251 (29 Dec 2026): a game fits its window; a child who cannot scroll must see all of it. In Bekzod's window, 1263 x 580
// (a 1920 x 1080 screen at 150 %, less the browser's own bars), 139 of the 468 steps did not fit. 1366 x 625 is what the
// bars leave of a small laptop.
const WINDOWS = [
  { width: 1263, height: 580 },
  { width: 1366, height: 625 },
] as const;

/**
 * What is wrong with the game on the screen: it scrolls, two of its parts lie on each other, or words stand out of what
 * they are written on. With `press` it then presses the round's button, or one of the answers.
 */
const wrong = (page: Page, press = -1) =>
  page.evaluate(async (n) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const main = document.querySelector("main")!;
    const play = main.querySelector(".fk-play");
    if (!play) return []; // played to its end
    const found: string[] = [];
    const say = play.querySelector("h2")!.textContent;
    const roll = main.scrollHeight - main.clientHeight;
    if (roll > 0) found.push(`"${say}" scrolls by ${roll} px`);
    const visible = (selector: string) => [...play.querySelectorAll<HTMLElement>(selector)].filter((e) => e.checkVisibility());
    const frame = visible("h2, .fk-do2, .fk-play-foot button, .fk-watcher, .fk-tag, .fk-plate");
    for (const card of visible(".fk-room [data-fk-target]")) {
      const picture = card.closest(".fk-sky, .fk-land"); // cuts off what stands out of it, such as a floating star
      const a = (picture ?? card).getBoundingClientRect();
      const name = `"${say}", ${card.getAttribute("aria-label")}`;
      if (!picture && Math.min(a.width, a.height) < 59.5) found.push(`${name} is only ${Math.round(a.width)} x ${Math.round(a.height)} px`);
      for (const part of frame) {
        if (part.contains(card) || card.contains(part)) continue;
        const b = part.getBoundingClientRect();
        const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (Math.min(wide, high) > 3) found.push(`${name} lies on ${part.getAttribute("aria-label") ?? part.className}`);
      }
    }
    const texts = document.createTreeWalker(play.querySelector(".fk-room")!, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const sign = texts.currentNode.parentElement!.closest<HTMLElement>(".fk-tag, .fk-plate, [data-fk-target]");
      if (!sign?.checkVisibility() || !/[\p{L}\d]/u.test(texts.currentNode.textContent!)) continue; // a picture may be cut off
      const words = document.createRange();
      words.selectNode(texts.currentNode);
      const [a, b] = [words, sign].map((x) => x.getBoundingClientRect());
      const out = Math.round(Math.max(b.left - a.left, a.right - b.right));
      if (out > 4) found.push(`"${say}", "${texts.currentNode.textContent}" stands out by ${out} px`);
    }
    const open = [...play.querySelectorAll<HTMLElement>("[data-fk-target]:not([disabled]):not([data-scan-skip])")].filter((b) => !b.matches(".fk-do2"));
    if (n >= 0) (open.find((b) => b.matches(".fk-act")) ?? open[n % Math.max(1, open.length)])?.click();
    return found;
  }, press);

test.describe("every step of every skill game fits a low laptop window (B251)", { tag: "@desktop" }, () => {
  const areas = [...new Set(SKILL_GAMES.map((g) => g.area))];
  areas.forEach((area, n) => {
    WINDOWS.forEach((size, w) => {
      // Every language has its turn, Russian where its words are the longest: the baskets, the bazaar.
      const lang = (["en", "uz", "ru"] as const)[(n + w) % 3];
      test(`${area}, ${size.width} x ${size.height}, ${lang}`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize(size);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.clock.install({ time: new Date("2026-09-29T10:00:00+05:00") });
        await page.addInitScript((l) => localStorage.setItem("fk_lang", JSON.stringify(l)), lang);
        await page.goto("/demo/games");
        await expect(page.locator("main .fk-room > *").first()).toBeVisible();
        const [game, step] = [page.locator("header select").first(), page.locator("header select").nth(1)];
        const found: string[] = [];
        for (const [g, { kind, steps }] of SKILL_GAMES.entries()) {
          if (SKILL_GAMES[g].area !== area) continue;
          await game.selectOption(String(g));
          for (let s = 0; s < steps.length; s++) {
            if (s) await step.selectOption(String(s));
            // What is shown first, the answers, what comes after an answer.
            for (let k = 0; k < 3; k++) {
              found.push(...(await wrong(page, s + k)).map((p) => `${kind} ${s + 1}: ${p}`));
              await page.clock.fastForward(1500);
            }
          }
        }
        expect([...new Set(found)]).toEqual([]);
      });
    });
  });
});

test("the games fit a low laptop window in child mode too (B251)", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize(WINDOWS[0]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_ali");
  await page.getByRole("button", { name: "Play now" }).click();
  await expect(page).toHaveURL(/\/play/);
  // Those with the least room to spare: rows of cards, a long keyboard, a board, a book.
  for (const kind of ["find_same", "type", "puzzle", "story"]) {
    await page.goto(`/play?game=${kind}&day=1&i=0&date=2026-09-29`);
    await childPress(page.getByRole("button", { name: T("play.start") }));
    await expect(page.locator("main .fk-room > *").first()).toBeVisible();
    for (const size of WINDOWS) {
      await page.setViewportSize(size);
      expect(await wrong(page), `${kind}, ${size.width} x ${size.height}`).toEqual([]);
    }
  }
});

test("the public \"Try it\" page shows a whole game at once on a laptop (B254)", { tag: "@desktop" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("fk_lang", JSON.stringify("ru"))); // the longest names
  await page.goto("/demo");
  const games = page.getByRole("navigation").getByRole("button");
  await expect(games).toHaveCount(6);
  for (const size of [...WINDOWS, { width: 1024, height: 700 }, { width: 1920, height: 950 }]) {
    await page.setViewportSize(size);
    for (const game of await games.all()) {
      await game.click();
      await expect(page.locator("main .fk-room > *").first()).toBeVisible();
      const what = `${await game.innerText()}, ${size.width} x ${size.height}`;
      expect(await wrong(page), what).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), what).toBeLessThanOrEqual(0);
    }
  }
});
