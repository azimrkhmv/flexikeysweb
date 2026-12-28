import { describe, expect, it } from "vitest";
import { SKILL_GAME_BY_ID } from "@/content/skillGames";
import { nextStep, parseRun, runQuery, TEST_GAMES, TEST_ROUNDS, testAreas } from "./dayRun";
import { makeRounds } from "./games";
import { AREAS, elo, difficulty, provenTier, type Area } from "./skill";

const none = Object.fromEntries(AREAS.map((a) => [a, { n: 0 }])) as Record<Area, { n: number }>;

describe("the day's run (B233)", () => {
  it("is kept for a reload and read back", () => {
    const run = { day: 3, date: "2026-12-28", games: [{ kind: "find_same", index: 0 }, { kind: "count", index: 2 }] };
    expect(parseRun(runQuery(run))).toEqual(run);
    expect(parseRun(runQuery({ ...run, games: [] }))).toEqual({ ...run, games: [] }); // all played
    expect(parseRun("game=sort&day=1&i=0&date=2026-12-28")).toBeUndefined(); // one planned game is not a run
    expect(parseRun("run=sort.0&day=1&date=nonsense")).toBeUndefined();
    expect(parseRun("")).toBeUndefined();
  });
});

describe("the starting test (B233)", () => {
  /** A child who gets every step up to `can` right on the first go, and misses every harder one. */
  const play = (can: number, first = 4) => {
    let step = first;
    let theta = 0;
    const right: number[] = [];
    for (let r = 0; r < TEST_ROUNDS; r++) {
      const ok = step <= can;
      const tier = Math.floor(step / 3) + 1;
      theta = elo(theta, r, difficulty(tier, (step % 3) + 1), ok);
      if (ok) right.push(tier);
      step = nextStep(step, ok, r, 11);
    }
    return { theta, tier: provenTier(1, right) };
  };

  it("stronger children come out with a higher level and more open tiers", () => {
    const thetas = [-1, 2, 5, 8, 11].map((can) => play(can).theta);
    expect(thetas).toEqual([...thetas].sort((a, b) => a - b));
    expect(play(-1).tier).toBe(1);
    expect(play(5).tier).toBe(2);
    expect(play(11).tier).toBe(4);
    expect(play(-1).theta).toBeLessThan(-1.5); // the next game is then an easy Seed step
  });

  it("stays on the twelve steps", () => {
    expect(nextStep(0, false, 0, 11)).toBe(0);
    expect(nextStep(11, true, 0, 11)).toBe(11);
  });

  it("asks each area once, and only areas without a level of their own", () => {
    expect(testAreas(none).map((x) => x.area)).toEqual(TEST_GAMES.map((x) => x.area));
    expect(testAreas({ ...none, attention: { n: 4 }, memory: { n: 2 } }).map((x) => x.area)).not.toContain("attention");
    expect(testAreas({ ...none, memory: { n: 2 } }).map((x) => x.area)).toContain("memory");
  });

  it("every step of its games can be asked as one question, in every language", () => {
    for (const { kind, area } of TEST_GAMES) {
      const game = SKILL_GAME_BY_ID[`${kind}-skill`];
      expect(game.area).toBe(area);
      for (const lang of ["en", "ru", "uz"] as const) for (const s of game.steps) expect(makeRounds(kind, s.settings as never, `t-${s.tier}-${s.step}`, lang, 1)).toHaveLength(1);
    }
  });
});
