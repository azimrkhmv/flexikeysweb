import { describe, expect, it } from "vitest";
import { AREA_OF, AREAS, chooseGames, corrected, difficulty, elo, gameLevel, levelCap, levelDifficulty, levelFor, levelTheta, liftedTop, moveAim, pCorrect, PLAY_P, playedLevel, speedCorrect, speedOpen, speedWindow, startingTheta, STEP, stepFor, tryDifficulty, weeklyNew, type Area, type Game, type StepN, type Tier } from "./skill";

describe("skill levels (spec §13)", () => {
  it("P(correct) = 1 / (1 + e^−(θ − d))", () => {
    expect(pCorrect(0, 0)).toBe(0.5);
    expect(pCorrect(1, 0)).toBeCloseTo(1 / (1 + Math.exp(-1)), 12);
    expect(pCorrect(-2, 1)).toBeCloseTo(1 / (1 + Math.exp(3)), 12);
  });

  it("θnew = θ + K × (correct − P), K = 1 / (1 + 0.05 n)", () => {
    expect(elo(0, 0, 0, true)).toBeCloseTo(0.5, 12); // K = 1, 1 − 0.5
    expect(elo(0, 0, 0, false)).toBeCloseTo(-0.5, 12);
    const k20 = 1 / (1 + 0.05 * 20); // = 0.5
    expect(elo(1, 20, 0, false)).toBeCloseTo(1 + k20 * (0 - pCorrect(1, 0)), 12);
    expect(Math.abs(elo(0, 100, 0, true))).toBeLessThan(Math.abs(elo(0, 0, 0, true))); // evidence builds, K shrinks
  });

  it("starts from the intake; a therapist's answers weigh more", () => {
    expect(startingTheta("access", { P23: 2, P24: 2, P26: 2 })).toBe(STEP);
    expect(startingTheta("access", { P23: 0, P24: 0, P26: 0 })).toBe(-STEP);
    expect(startingTheta("memory", { P19: 0 }, { P19: 2 })).toBeCloseTo((4 / 3) * STEP - STEP, 12); // (0·1 + 2·2) / 3
    expect(startingTheta("numeracy", {})).toBe(0);
  });

  it("the play check wins over the intake by one step at most", () => {
    expect(corrected(-STEP, "yes")).toBe(0); // two steps apart: moves one
    expect(corrected(0, "yes")).toBe(STEP);
    expect(corrected(STEP, "not_yet")).toBe(0);
  });

  it("three slots: easy win from the strongest area, growth from the weakest that has a game, the child's choice", () => {
    const games: Game[] = [
      { activityId: "a1", kind: "find_same", level: 1, area: "attention", tier: 1, step: 1 },
      { activityId: "a9", kind: "find_same", level: 0, area: "attention", tier: 3, step: 1 },
      { activityId: "m3", kind: "missing", level: 3, area: "memory", tier: 1, step: 1 },
      { activityId: "l5", kind: "listen_pick", level: 5, area: "literacy", tier: 1, step: 2 },
    ];
    const theta = Object.fromEntries(AREAS.map((a) => [a, 0])) as Record<Area, number>;
    theta.attention = 1;
    theta.memory = -1;
    theta.numeracy = -3; // no unlocked game: never the growth slot
    const [easy, growth, choice] = chooseGames(theta, games);
    expect([easy.slot, easy.area, growth.slot, growth.area, choice.slot]).toEqual(["easy_win", "attention", "growth", "memory", "choice"]);
    // easy win: the level closest to θ − ln(0.85 / 0.15) ≈ −0.73: level 1 (d = −1.5) beats level 9 (d = 0.9)
    expect(easy.games[0].activityId).toBe("a1");
    expect(choice.games).toHaveLength(4);
    expect(pCorrect(theta.attention, difficulty(1, 1))).toBeGreaterThan(0.85);
  });

  it("difficulty: 12 even steps from Seed 1 (−1.5) to Summit 3 (2.9); old tries keep the world-level formula", () => {
    expect(difficulty(1, 1)).toBeCloseTo(-1.5, 12);
    expect(difficulty(4, 3)).toBeCloseTo(2.9, 12);
    expect(difficulty(2, 1) - difficulty(1, 3)).toBeCloseTo(0.4, 12);
    expect(tryDifficulty({ level: 6 })).toBe(levelDifficulty(6));
    expect(tryDifficulty({ level: 0, tier: 3, step: 2 })).toBe(difficulty(3, 2));
  });

  it("every game kind trains one area", () => {
    for (const area of Object.values(AREA_OF)) expect(AREAS).toContain(area);
  });
});

describe("game levels 1 to 10 (B239)", () => {
  const LEVELS = Array.from({ length: 10 }, (_, k) => k + 1);
  const steps: Game[] = ([1, 2, 3, 4] as Tier[]).flatMap((tier) => ([1, 2, 3] as StepN[]).map((step) => ({ activityId: "find_same-skill", kind: "find_same", level: 0, area: "attention" as const, tier, step })));

  it("the ten levels go evenly over the twelve steps, and the θ of a level gives that level back", () => {
    expect(LEVELS.map((l) => gameLevel(levelTheta(l)))).toEqual(LEVELS);
    expect(LEVELS.map((l) => stepFor(levelTheta(l)).tier)).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4, 4]);
    expect(stepFor(levelTheta(1))).toEqual({ tier: 1, step: 1 });
    expect(stepFor(levelTheta(10))).toEqual({ tier: 4, step: 3 });
    expect([gameLevel(-9), gameLevel(9)]).toEqual([1, 10]);
  });

  it("a level plays the step where about three answers in four are right", () => {
    for (let theta = -2.93; theta < 5; theta += 0.137) {
      const s = stepFor(theta);
      expect(levelFor(theta, PLAY_P, steps)).toMatchObject(s);
      if (theta > -0.2 && theta < 3.9) expect(Math.abs(pCorrect(theta, difficulty(s.tier, s.step)) - PLAY_P)).toBeLessThan(0.05);
    }
  });

  it("Free plays levels 1 to 3; Pro as far as the child has opened", () => {
    expect([1, 2, 3, 4].map((top) => levelCap(top, true))).toEqual([3, 5, 8, 10]);
    expect(levelCap(4, false)).toBe(3);
    expect(playedLevel(4, 2, true)).toBe(5);
    expect(playedLevel(4, 2, false)).toBe(3);
    expect(playedLevel(-1, 4, true)).toBe(1);
  });

  it("an adult's level opens its games, stays apart from θ, and goes on with the child's answers", () => {
    expect(playedLevel(0, 1, true)).toBe(2);
    expect(playedLevel(0, 1, true, levelTheta(7))).toBe(7);
    expect(playedLevel(0, 1, false, levelTheta(7))).toBe(3); // the family is on Free again
    expect([liftedTop(1), liftedTop(1, levelTheta(7)), liftedTop(4, levelTheta(2))]).toEqual([1, 3, 4]);

    const play = (from: number, answers: boolean[]) =>
      answers.reduce((aim, right, k) => {
        const s = stepFor(aim);
        return moveAim(aim, k, difficulty(s.tier, s.step), right);
      }, levelTheta(from));
    expect(gameLevel(play(5, [true, true, true, true]))).toBe(6);
    expect(gameLevel(play(5, [false, false]))).toBeLessThan(5);
    // Eight questions with three in four right: the level fits, so it stays.
    expect(gameLevel(play(5, [true, true, true, false, true, true, true, false]))).toBe(5);
    // Far too hard: one game brings it down by itself.
    expect(gameLevel(play(9, [false, true, false, false, true, false, false, false]))).toBeLessThanOrEqual(5);
  });
});

describe("Speed (games spec §7)", () => {
  const touch = { inputMode: "touch", repeatLock: false, releaseOk: true };
  const steady = (n: number, events = 0) => Array.from({ length: n }, (_, k) => k < events);
  it("opens only for steady touch: no dwell, no switch, no repeat guard, 30 tries with under 10% access events", () => {
    expect(speedOpen(touch, steady(30))).toBe(true);
    expect(speedOpen(touch, steady(29))).toBe(false);
    expect(speedOpen(touch, steady(30, 3))).toBe(false);
    expect(speedOpen({ ...touch, inputMode: "dwell" }, steady(60))).toBe(false);
    expect(speedOpen({ ...touch, inputMode: "switch" }, steady(60))).toBe(false);
    expect(speedOpen({ ...touch, repeatLock: true }, steady(60))).toBe(false);
    expect(speedOpen({ ...touch, releaseOk: false }, steady(60))).toBe(false);
    expect(speedOpen(null, steady(60))).toBe(false);
  });
  it("windows: Seed 3000, Sprout 2000, Tree 1300, Summit 800 ms, evenly between; right only within the window", () => {
    expect([1, 2, 3, 4].map((tier) => speedWindow(tier, 1))).toEqual([3000, 2000, 1300, 800]);
    expect(speedWindow(1, 2)).toBe(2667);
    expect(speedWindow(4, 3)).toBe(800);
    expect(speedCorrect(true, 3000, 1, 1)).toBe(true);
    expect(speedCorrect(true, 3001, 1, 1)).toBe(false);
    expect(speedCorrect(false, 100, 1, 1)).toBe(false);
    expect(speedCorrect(true, null, 1, 1)).toBe(false);
  });
});

describe("at most one new game a week (spec §13)", () => {
  const g = (activityId: string, kind: keyof typeof AREA_OF): Game => ({ activityId, kind, level: 1, area: AREA_OF[kind], tier: 1, step: 1 });
  const unlocked = [g("f", "find_same"), g("m", "missing"), g("s", "sort"), g("s2", "sort")];
  it("offers one new kind when none was new this week, and keeps every kind already played", () => {
    const played = new Map<Game["kind"], string>([["find_same", "2026-09-01"]]);
    expect(weeklyNew(unlocked, played, "2026-10-01").map((x) => x.activityId)).toEqual(["f", "m"]);
  });
  it("offers none while this week's new game is still new; the played ones stay", () => {
    const played = new Map<Game["kind"], string>([["find_same", "2026-09-01"], ["missing", "2026-09-28"]]);
    expect(weeklyNew(unlocked, played, "2026-10-01").map((x) => x.activityId)).toEqual(["f", "m"]);
    expect(weeklyNew(unlocked, played, "2026-10-06").map((x) => x.activityId)).toEqual(["f", "m", "s", "s2"]); // a week later
  });
});
