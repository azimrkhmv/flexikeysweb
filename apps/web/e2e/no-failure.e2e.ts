import { expect, test, type Locator, type Page } from "@playwright/test";
import { LEVELS } from "../src/content/levels";
import { SKILL_GAMES, type SkillGame } from "../src/content/skillGames";
import { makeRounds, type RoundOf, type SettingsOf, type SkillKind } from "../src/lib/games";
import { daySeed } from "../src/lib/games/rng";
import { fastSortFits, snapSame } from "../src/lib/games/speed";
import { speedWindow } from "../src/lib/skill";
import { childPress, loginAs } from "./helpers";
import { T } from "./journeys/guard";
import { failureSounds, heardWrong, silent, watchChild, type Heard } from "./noFailure";

// B211, product rule 7: a wrong answer shows no timer, no red and no X and plays no failure sound, in EVERY game.
// The games come from the content (SKILL_GAMES and LEVELS), so a new game is played here by itself: the test presses
// what the child could press until the game takes an answer as wrong. A game where that never happens fails, unless it
// is in NO_WRONG with the reason. Rule 5 on the way: a touch beside the answers gives no sound and shows nothing.

/** Games with no wrong answer, and why. The test plays them too, and fails if one of them does give a wrong answer. */
const NO_WRONG: Record<string, { why: string; miss?: string; red?: true }> = {
  // `miss`: the last dot or stone. It is a picture until its turn comes, not a button: a touch on it does nothing.
  // `red`: the child paints with all the colours, red too.
  path: { why: "only the next stone can be chosen", miss: "main section span.absolute[aria-hidden] >> nth=-1" },
  trace: { why: "only the next dot can be chosen", miss: "main section span.absolute[aria-hidden] >> nth=-1" },
  dots: { why: "only the next dot can be chosen", miss: "main section span.absolute[aria-hidden] >> nth=-1" },
  color: { why: "free painting: any colour is right", red: true },
  paint: { why: "free painting: any colour is right", red: true },
  maze: { why: "exploring: a wall cannot be chosen, and a way that leads nowhere is saved without right or wrong (draw.tsx)" },
};

/**
 * The step to play is the first one. These games also have a step with another way to be wrong (its own code), or none
 * at step 1; the step is found by its settings, so a new step table keeps working.
 */
const ALSO: Partial<Record<SkillKind, ((s: Record<string, unknown>) => boolean)[]>> = {
  odd_one_out: [(s) => Number(s.options) > 16], // first the row, then the picture
  missing: [(s) => s.change === "swap"], // tap the two that changed places
  bazaar: [(s) => s.mode === "pay"], // the wallet
};
const INSTEAD: typeof ALSO = {
  grow_cloudy: [(s) => s.rule === "size", (s) => s.rule === "order"], // before that any raindrop is right
  tap_star: [(s) => Number(s.moons) > 0], // before that there are only stars
};
function stepsOf(g: SkillGame) {
  const find = (is: (s: Record<string, unknown>) => boolean) => {
    const k = g.steps.findIndex((s) => is(s.settings));
    if (k < 0) throw new Error(`${g.kind}: no step has these settings any more; change ALSO or INSTEAD`);
    return k + 1;
  };
  return [...new Set(INSTEAD[g.kind]?.map(find) ?? [1, ...(ALSO[g.kind] ?? []).map(find)])];
}

/** Buttons that help and are no answer. */
const HELPERS = ["act.replay", "act.watch_again", "act.skill.help", "act.skill.cloudy.again", "act.skill.shop.again"];
const helpers = (lang: "en" | "uz") => HELPERS.map((k) => T(k, {}, lang));

/** The timers and the clock of the page follow the test, so nobody waits for a game that shows something first. */
async function open(page: Page) {
  await page.clock.install({ time: new Date("2026-09-29T10:00:00+05:00") });
  await page.addInitScript(() => localStorage.getItem("fk_lang") ?? localStorage.setItem("fk_lang", '"en"'));
  await watchChild(page);
}

/** Waits until the page is at rest, and remembers how it looks. */
const settle = (page: Page) => page.evaluate(() => window.fkWatch.settle());
/** The sounds since the last time. */
const take = (page: Page) => page.evaluate(() => window.fkWatch.take());

/** What of rule 7 a wrong answer brought: its sounds, and what appeared on the page. */
async function afterWrong(page: Page, heard: Heard, ms = 400) {
  return [...failureSounds(heard), ...(await page.evaluate((t) => window.fkWatch.appeared(t), ms))];
}

/** A touch of the screen at this place, whatever is there. */
async function touch(page: Page, place: string) {
  await expect(async () => {
    const box = await page.locator(place).first().boundingBox({ timeout: 1000 });
    expect(box).not.toBeNull(); // the game was just drawing itself again
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  }).toPass({ intervals: [50], timeout: 10_000 });
}

/** A touch at this place chooses nothing: no sound, and nothing of rule 7 appears (rule 5). */
async function missedTouch(page: Page, place: string) {
  const box = (await page.locator(place).first().boundingBox())!;
  await take(page);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const heard = await take(page);
  const found = await afterWrong(page, heard, 150);
  return [...(silent(heard) ? [] : ["a touch that missed made a sound"]), ...found].map((p) => `missed touch: ${p}`);
}

/** Lets the time of the page run until the child can choose something; false when the game is finished. */
async function untilChoice(page: Page, skip: string[]) {
  let over = false;
  await expect
    .poll(
      async () => {
        if (await page.evaluate((s) => window.fkWatch.choices(s).length > 0, skip)) return true;
        over = await page.getByRole("heading", { name: FINISHED }).isVisible();
        if (!over) await page.clock.fastForward(900);
        return over;
      },
      { intervals: [20], timeout: 20_000 },
    )
    .toBe(true);
  return !over;
}
const FINISHED = new RegExp(`^(${T("skill.demo.finished", {}, "en")}|${T("act.demo.finished", {}, "en")})$`);

/** The game of the open page begins; the first touch turns the sound on. */
async function start(page: Page) {
  await touch(page, "main section h2");
  await untilChoice(page, helpers("en"));
}

/** Plays with presses here and there until `wrongs` answers were wrong; gives everything of rule 7 that went wrong. */
async function playWrong(page: Page, wrongs = 1, skip = helpers("en")) {
  const found: string[] = [];
  let n = 0;
  let seen = 0;
  for (let k = 0; k < 80 && seen < wrongs; k++) {
    if (!(await untilChoice(page, skip))) {
      await page.reload(); // the presses happened to be right to the end: once more, with other presses
      await start(page);
    }
    found.push(...(await settle(page)));
    n = (n * 16807 + 11) % 2147483647;
    const r = await page.evaluate(([i, s]) => window.fkWatch.press(i, s), [n, skip] as const);
    if (r && heardWrong(r.heard)) {
      seen++;
      found.push(...(await afterWrong(page, r.heard)));
    } else if (r) found.push(...failureSounds(r.heard));
    await page.clock.fastForward(1300); // past the guard against double presses, two cards turn back, and the warm-up goes to its next part (1.2 s)
  }
  if (seen < wrongs) found.push(`only ${seen} of ${wrongs} wrong answers in 80 presses: a game without wrong answers must be in NO_WRONG, with the reason`);
  return { found, seen };
}

/** A game of NO_WRONG: a touch on what is not the next one, and some presses; none is ever taken as wrong. */
async function playFree(page: Page, { miss, red }: (typeof NO_WRONG)[string]) {
  const found: string[] = [];
  const skip = helpers("en");
  let n = 0;
  for (let k = 0; k < 12; k++) {
    if (!(await untilChoice(page, skip))) break; // played to the end
    found.push(...(await settle(page)));
    if (!k && miss) found.push(...(await missedTouch(page, miss)));
    n = (n * 16807 + 11) % 2147483647;
    const r = (await page.evaluate(([i, s]) => window.fkWatch.press(i, s), [n, skip] as const))!;
    if (heardWrong(r.heard)) found.push(`"${r.label}" was taken as a wrong answer: this game is no longer one for NO_WRONG`);
    found.push(...failureSounds(r.heard));
    if (k < 4) {
      const now = await page.evaluate(() => window.fkWatch.appeared(150));
      found.push(...now.filter((p) => !p.startsWith("a number") && !(red && p.startsWith("red")))); // the numbers of the dots go when the picture is done
    }
    await page.clock.fastForward(400);
  }
  return found;
}

/**
 * Speed games play no sound for an answer, right or wrong, so the wrong answer comes from the round itself: for item k,
 * the button that is wrong, or null when nothing can be wrong with this item. A new Speed game needs its line here.
 */
const SPEED_WRONG: Partial<Record<SkillKind, (round: never, k: number) => string | null>> = {
  quick_snap: (r: RoundOf<"quick_snap">, k) => T(snapSame(r, k + 1) ? "act.skill.no" : "act.skill.yes", {}, "en"),
  tap_star: (r: RoundOf<"tap_star">, k) => (r.items[k].star ? null : T("skill.shape.moon", {}, "en")),
  fast_sort: (r: RoundOf<"fast_sort">, k) => boxLabel(r.boxes.find((b) => !fastSortFits(b, r.items[k]))!),
};
const boxLabel = (box: string) => T(box.startsWith("cat:") ? `skill.cat.${box.slice(4)}` : `skill.color.${box.slice(6)}`, {}, "en");

async function playSpeed(page: Page, g: SkillGame, step: number) {
  const wrongOf = SPEED_WRONG[g.kind] as ((round: unknown, k: number) => string | null) | undefined;
  if (!wrongOf) return ["a new Speed game: add its wrong answer to SPEED_WRONG"];
  const at = g.steps[step - 1];
  const [round] = makeRounds(g.kind, at.settings as unknown as SettingsOf<SkillKind>, daySeed("demo", "0", g.id), "en");
  const ms = speedWindow(at.tier, at.step);
  const item = async () => Number(await page.locator("main [role=progressbar]").first().getAttribute("aria-valuenow"));
  const skip = helpers("en");
  const found: string[] = [];
  await page.evaluate(([l, s]) => window.fkWatch.press(l, s), [T("act.skill.go", {}, "en"), skip] as const);

  // One item is left alone: it floats away with no sound (rule 5: a missed tap is not shown as a wrong answer).
  for (let tries = 0; ; tries++) {
    await untilChoice(page, skip);
    found.push(...(await settle(page)));
    const k = await item();
    // No bar and no number runs with the item's time, looked at while it waits.
    await page.clock.fastForward(ms / 3);
    found.push(...(await page.evaluate(() => window.fkWatch.idle())));
    await take(page);
    const logged = () => page.evaluate(() => window.fkInput?.events.length ?? 0); // the game writes down that nobody tapped
    const before = await logged();
    for (let n = 0; n < 60 && (await logged()) === before; n++) await page.clock.fastForward(100);
    if ((await logged()) === before) return [...found, "an item left alone did not go away"];
    const gone = await page.evaluate(() => window.fkWatch.appeared(150));
    if (!silent(await take(page))) found.push("an item left alone made a sound");
    if ((await item()) === k) {
      found.push(...gone);
      break;
    }
    if (tries > 2) return [...found, "the next item always came too soon to look at the one left alone"];
  }

  // Then a wrong answer.
  for (let k = 0; k < 40; k++) {
    await untilChoice(page, skip);
    if (await page.getByRole("button", { name: T("act.done", {}, "en") }).isVisible()) break; // all the items came
    const label = wrongOf(round, await item());
    if (label) {
      found.push(...(await settle(page)));
      const before = await item();
      const r = await page.evaluate(([l, s]) => window.fkWatch.press(l, s), [label, skip] as const);
      if (!r) continue;
      const next = await afterWrong(page, r.heard, Math.min(400, ms * 0.25)); // before the next item comes
      if ((await item()) !== before) return [...found, "the next item came too soon to look at the wrong answer"];
      return [...found, ...next];
    }
    // Nothing to do wrong here, or it floated away just now: the next item.
    for (const k = await item(); (await item()) === k; ) await page.clock.fastForward(ms / 5);
  }
  return [...found, "no item came that could be answered wrongly"];
}

/** Opens a game, touches beside the answers, waits a moment, and answers wrongly. */
async function playGame(page: Page, url: string, kind: string, speed?: () => Promise<string[]>) {
  await page.goto(url);
  await start(page);
  const found = await settle(page);
  found.push(...(await missedTouch(page, "main section h2")));
  // A second and a half in which nobody does anything: nothing counts down.
  await page.clock.fastForward(1500);
  found.push(...(await page.evaluate(() => window.fkWatch.idle())));
  if (speed) found.push(...(await speed()));
  else if (NO_WRONG[kind]) found.push(...(await playFree(page, NO_WRONG[kind])));
  else found.push(...(await playWrong(page)).found);
  return [...new Set(found)].map((p) => `${url}: ${p}`);
}

test.describe("no failure on the child's screens (rule 7)", { tag: "@desktop" }, () => {
  // Every skill game (the two featured Cloudy games among them), one test for each area.
  for (const area of [...new Set(SKILL_GAMES.map((g) => g.area))])
    test(`skill games: ${area}`, async ({ page }) => {
      const games = SKILL_GAMES.filter((g) => g.area === area).flatMap((g) => stepsOf(g).map((step) => ({ g, step })));
      test.setTimeout(20_000 * games.length);
      await open(page);
      const found: string[] = [];
      for (const { g, step } of games) found.push(...(await playGame(page, `/demo/games?game=${g.kind}&step=${step}`, g.kind, g.area === "speed" ? () => playSpeed(page, g, step) : undefined)));
      expect(found).toEqual([]);
    });

  // Every kind of game in the theme worlds.
  const kinds = [...new Set(LEVELS.flatMap((l) => l.activities.map((a) => a.kind)))];
  for (const half of [0, 1])
    test(`theme worlds, part ${half + 1}`, async ({ page }) => {
      const mine = kinds.filter((_, k) => k % 2 === half);
      test.setTimeout(20_000 * mine.length);
      await open(page);
      const found: string[] = [];
      for (const kind of mine) found.push(...(await playGame(page, `/demo?kind=${kind}`, kind)));
      expect(found).toEqual([]);
    });

  test("NO_WRONG names only games that exist", () => {
    const all = new Set<string>([...kinds, ...SKILL_GAMES.map((g) => g.kind)]);
    expect(Object.keys(NO_WRONG).filter((k) => !all.has(k))).toEqual([]);
  });

  // The real child mode, with Cloudy beside the game, his words, and the tries that are saved.
  test("child mode: five wrong answers, a double press, My Voice and the warm-up", async ({ page }) => {
    test.setTimeout(90_000);
    const skip = helpers("uz"); // Ali's screens are in Uzbek
    const press = (b: Locator) => b.evaluate((x: HTMLElement) => x.click()); // not Enter: that one belongs to "Next" when it is there
    await open(page);
    await loginAs(page, "Parent");
    await page.goto("/parent/child/ch_ali");
    await page.getByRole("button", { name: "Play now" }).click();
    await expect(page).toHaveURL(/\/play/);
    await page.goto("/play?game=find_same&day=1&i=0&date=2026-09-29");
    await childPress(page.getByRole("button", { name: T("play.start") }));
    await page.clock.fastForward(2000); // Cloudy's hello

    // Five mistakes: Cloudy's "try again" words, then the hint, then the other cards fade (kit.tsx useHint).
    const { found, seen } = await playWrong(page, 5, skip);
    expect(found).toEqual([]);

    // Rule 5: a second press right after the first is a tremor. It has no sound and shows nothing.
    await untilChoice(page, skip);
    await settle(page);
    await page.evaluate((s) => window.fkWatch.press(0, s), skip);
    await settle(page);
    const again = await page.evaluate((s) => [window.fkWatch.press(0, s), window.fkWatch.press(0, s)], skip);
    expect(silent(again[1]!.heard)).toBe(true);

    // What was saved: the answers heard as wrong are the ones saved as wrong; the double press is not one of them.
    await page.clock.fastForward(6000);
    const tries = () => page.evaluate(() => (JSON.parse(localStorage.getItem("fk_db_v1")!).tries ?? []) as { game: string; outcome: string; accessEvent: boolean; sessionId: string }[]);
    await expect.poll(async () => (await tries()).some((t) => t.accessEvent)).toBe(true);
    const all = await tries();
    const mine = all.filter((t) => t.sessionId === all[all.length - 1].sessionId);
    expect(mine.filter((t) => t.outcome === "wrong").length).toBeGreaterThanOrEqual(seen);
    expect(mine.filter((t) => t.accessEvent).every((t) => t.outcome === "skipped")).toBe(true);

    // My Voice has no right and wrong: every card says its word, also "no" and "stop".
    await page.clock.fastForward(1000);
    await press(page.getByRole("button", { name: T("play.nav.aac") }));
    const voice = page.getByRole("dialog", { name: T("play.nav.aac") });
    for (const word of ["yoʻq", "toʻxta", "yordam", "ha"]) {
      const card = voice.getByRole("button", { name: word, exact: true });
      const picture = (await card.innerText()).split("\n")[0]; // it goes into the sentence: 👎 is the picture of "no"
      await page.clock.fastForward(700);
      await settle(page);
      await take(page);
      await press(card);
      const heard = await take(page);
      expect(heard.said).toEqual([word]);
      expect(heardWrong(heard)).toBe(false);
      expect((await afterWrong(page, { ...heard, said: [] }, 150)).filter((p) => p !== `a failure sign: the sign ${picture}`), word).toEqual([]);
    }
    await page.clock.fastForward(700);
    await press(voice.getByRole("button", { name: T("play.menu.continue") }));
    await expect(voice).toBeHidden();

    // The warm-up: its last part is a choice of two.
    await page.clock.fastForward(700);
    await press(page.getByRole("button", { name: T("play.back") }));
    await page.clock.fastForward(700);
    await press(page.getByRole("button", { name: T("warm.title") }));
    await expect(page.getByRole("heading", { name: T("warm.anywhere") })).toBeVisible();
    expect((await playWrong(page, 1, skip)).found).toEqual([]);
  });
});
