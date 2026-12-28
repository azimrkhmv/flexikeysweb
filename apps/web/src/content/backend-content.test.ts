import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AREA_GAMES, knownLevels, mixDays, type KnownLevels } from "@/lib/mix";
import { buildRoadmap, GOAL_GAMES, type PlanInput } from "@/lib/roadmap";
import { AREA_OF, AREA_QUESTIONS, AREAS, bestLevel, chooseGames, corrected, difficulty, elo, gameLevel, history, levelCap, levelDifficulty, levelFor, levelTheta, moveAim, openSkillSteps, openTiers, pCorrect, playedLevel, provenTier, shownLevel, skillLevel, speedCorrect, speedOpen, speedWindow, START_FROM, startingTheta, stepFor, topStep, weekStart, weeklyNew, type Area, type Bucket, type Game, type Snapshot, type StepRef } from "@/lib/skill";
import { LEVELS } from "./levels";
import { SKILL_GAMES } from "./skillGames";
import type { GoalKey, TherapistInput } from "@/lib/types";
import { intake as intakeText } from "@/messages/intake";
import { DAILY_QUESTIONS } from "./daily";
import { districtsWithoutLabel, REGIONS } from "./districts";
import { exerciseLibrary, KIT_TOOLS } from "./exercises";
import { STEPS, type Answers } from "./intake";
import { QUICK_CHILDREN, quickOf } from "./personas";
import { pView } from "./questionnaireBridge";

// Files for the Python backend (TASKS.md, tasks A1.6, A2.3, A3.3, A4.3, A5.5, A6.6), kept next to the code they come from, like
// levels.manifest.json: the backend validates intake answers with intake.json, seeds the exercise library from
// exercises.json, and its roadmap engine must produce exactly the plans in roadmap_cases.json (and the daily mix of
// games in mix_cases.json) — so the server and the app can never disagree. Regenerate with UPDATE_BACKEND=1 npm test, then copy them to the backend.
const BACKEND = new URL("./backend/", import.meta.url);

function check(path: string, value: unknown) {
  const url = new URL(path, BACKEND);
  const json = `${JSON.stringify(value, null, 1)}\n`;
  if (process.env.UPDATE_BACKEND) writeFileSync(url, json);
  expect(readFileSync(url, "utf8"), `${path} is stale — run UPDATE_BACKEND=1 npm test`).toBe(json);
}

const LIB = exerciseLibrary("seed", "2026-10-01T00:00:00Z");
/** Every playable step of the theme worlds: its activity id, kind, world level, area, tier and step. */
const WORLD_GAMES: Game[] = LEVELS.flatMap((l) => l.activities.flatMap((a) => a.steps.map((s) => ({ activityId: a.id, kind: a.kind, level: l.n, area: a.area, tier: s.tier, step: s.step }))));
/** ... and of the skill games (level 0, games spec §2.3), twelve steps each. */
const SKILL_STEPS: Game[] = SKILL_GAMES.flatMap((g) => g.steps.map((s) => ({ activityId: g.id, kind: g.kind, level: 0, area: g.area, tier: s.tier, step: s.step, ...(s.needs ? { needs: s.needs } : {}) })));
const GAMES: Game[] = [...WORLD_GAMES, ...SKILL_STEPS];
/** A step's name in the cases: activity id @ tier . step (a skill game's id is the same for its 12 steps). */
const stepKey = (g: Game) => `${g.activityId}@${g.tier}.${g.step}`;
const TIER_CASES: { top: Partial<Record<Area, number>>; pro: boolean }[] = [
  { top: {}, pro: false },
  { top: {}, pro: true },
  { top: { attention: 3, memory: 2 }, pro: false },
  { top: { attention: 3, memory: 2 }, pro: true },
  { top: { attention: 4, memory: 4, flexibility: 2, reasoning: 3, literacy: 2, numeracy: 4 }, pro: true },
  // B85: Opposite Day's Summit (colour words) needs Language tier 3 as well.
  { top: { flexibility: 4, literacy: 2 }, pro: true },
  { top: { flexibility: 4, literacy: 3 }, pro: true },
];

/** Access settings for the Speed cases (snake_case, as the server stores them); null = no play check yet. */
const SPEED_ACCESS = [
  null,
  { input_mode: "touch", repeat_lock: false, release_ok: true },
  { input_mode: "touch", repeat_lock: true, release_ok: true },
  { input_mode: "touch", repeat_lock: false, release_ok: false },
  { input_mode: "dwell", repeat_lock: false, release_ok: true },
  { input_mode: "switch", repeat_lock: false, release_ok: true },
];

/** "Can do now" cases (B89): which step is the hardest with 3 right tries. */
const rightTries = (activityId: string, tier: number, step: number, right: number, wrong = 0) => [
  ...Array.from({ length: right }, () => ({ activityId, tier, step, correct: true })),
  ...Array.from({ length: wrong }, () => ({ activityId, tier, step, correct: false })),
];
const TOP_STEP_CASES = [
  [],
  rightTries("find_same-skill", 1, 1, 2, 5),
  rightTries("find_same-skill", 1, 1, 3),
  [...rightTries("find_same-skill", 1, 1, 6), ...rightTries("find_same-skill", 2, 1, 3, 4), ...rightTries("scene-skill", 1, 3, 9)],
  [...rightTries("find_same-skill", 2, 2, 3), ...rightTries("scene-skill", 2, 2, 4)],
  [...rightTries("scene-skill", 2, 2, 3), ...rightTries("find_same-skill", 2, 2, 3)],
  [...rightTries("story-skill", 3, 1, 2), ...rightTries("scene-skill", 2, 3, 3, 1)],
];
const snakeRef = (r: StepRef | null) => r && { activity_id: r.activityId, tier: r.tier, step: r.step };
const snap = (weekStart: string, theta: number, n: number, top: StepRef | null = null): Snapshot => ({ weekStart, theta, n, top });
const HISTORY_CASES: { snaps: Snapshot[]; thisWeek: string; now: number | null }[] = [
  { snaps: [], thisWeek: "2026-11-09", now: null },
  { snaps: [snap("2026-11-09", 0.2, 6)], thisWeek: "2026-11-09", now: null },
  {
    snaps: [
      snap("2026-09-07", -1, 12, { activityId: "find_same-skill", tier: 1, step: 1 }),
      snap("2026-09-28", -0.4, 30, { activityId: "find_same-skill", tier: 1, step: 3 }),
      snap("2026-10-12", 0.3, 44, { activityId: "scene-skill", tier: 2, step: 1 }),
      snap("2026-11-02", 1.1, 70, { activityId: "scene-skill", tier: 2, step: 3 }),
    ],
    thisWeek: "2026-11-09",
    now: 50,
  },
  // A child who got worse: the line goes down, the best level stays the highest ever shown.
  { snaps: [snap("2026-10-19", 2, 40), snap("2026-10-26", 0.5, 52, { activityId: "pipes-skill", tier: 1, step: 2 })], thisWeek: "2026-11-09", now: 40 },
  // Across a new year.
  { snaps: [snap("2025-12-22", 0, 15), snap("2025-12-29", 0.4, 20)], thisWeek: "2026-01-05", now: 54 },
];

/** The roadmap in the backend's field names; key order is part of the contract (the hash covers it). */
const canon = (r: ReturnType<typeof buildRoadmap>) =>
  JSON.stringify({
    child_id: r.childId,
    round: r.round,
    start_date: r.startDate,
    days: r.days.map((d) => ({
      date: d.date,
      exercises: d.exercises.map((e) => ({ video_id: e.videoId, level: e.level })),
      games: d.games.map((g) => ({ kind: g.kind, minutes: g.minutes })),
    })),
    reasons: r.reasons.map((x) => ({ slot: x.slot, goal: x.goal, ref: x.ref, level: x.level })),
    exercises_allowed: r.exercisesAllowed,
  });

function roadmapCases() {
  const base: Answers = {
    P9: ["speech_delay"], P12: "walks", P13: "never", P14: ["nothing"], P15: "no", P17: "no",
    P20: 1, P21: 1, P23: 2, P24: 2, P26: 2, P33: ["walk", "hands", "communicate"], P34: "20",
  };
  const input = (answers: Answers, extra: Partial<PlanInput> = {}): PlanInput => ({
    childId: "c1", round: 1, birthDate: "2019-05-01", startDate: "2026-10-12", lang: "uz", answers, healthConsent: true, ...extra,
  });
  const th: TherapistInput = { restrictions: ["jumping", "standing"], goals: ["sit"], assign: ["bunny_hops", "sit_to_stand"], exclude: ["putty_squeeze"], legBalanceApproved: true, gmfcs: 2 };

  const inputs: PlanInput[] = [
    input(base),
    input({ ...base, P34: "10" }),
    input({ ...base, P34: "30" }),
    input({ P33: ["hands"], P34: "20" }, { healthConsent: false }),
    input(base, { lang: "ru", birthDate: "2023-01-15" }),
    input(base, { lang: "en", birthDate: "2012-03-31", round: 2 }),
    input({ ...base, P33: null, P34: null, P23: 0, P24: 0, P26: null }, { tools: ["putty", "cards"] }),
    input({ ...base, P17: "sometimes", P33: ["communicate", "eat", "school"] }, { birthDate: "2008-10-12" }),
    input(base, { therapist: { restrictions: [], goals: ["sit"], assign: [], exclude: [], legBalanceApproved: false } }),
    input({ ...base, P33: ["memory", "attention", "literacy"], P34: "30" }), // B75
    input({ ...base, P33: ["numeracy"] }),
  ];
  // B103: the quick start's sample children (lib/quickPlan.test.ts proves no fuller answer forbids what is in them).
  for (const [, full] of QUICK_CHILDREN) {
    const quick = quickOf(full, "2026-10-12");
    inputs.push(input(pView(quick, "2026-10-12") as Answers, { birthDate: String(quick.A2) }));
  }
  // Every 7th of the safety combinations in lib/roadmap.test.ts.
  const p12 = ["walks", "walks_help", "walker", "wheelchair", "needs_help_sit", null];
  const p13 = ["last_year", "earlier", "never", null];
  const p14: (string[] | null)[] = [["nothing"], ["jumping"], ["prone", "neck_flexion"], ["single_leg_weight"], null];
  const p15 = [["no"], ["yes", ["legs"]], ["yes", ["hands", "trunk"]], [null]] as const;
  let n = 0;
  for (const a12 of p12) for (const a13 of p13) for (const a14 of p14) for (const [a15, part] of p15) for (const a9 of [["cp"], ["autism"]]) for (const therapist of [undefined, th]) {
    if (n++ % 7) continue;
    inputs.push(input({ ...base, P9: a9, P12: a12, P13: a13, P14: a14, P15: a15, P15_part: part ? [...part] : undefined, P34: "30" }, { therapist }));
  }
  return inputs.map((i, k) => {
    const out = canon(buildRoadmap(i, LIB));
    // The first few keep the whole plan so a mismatch is readable; the rest only a hash.
    return { input: i, sha256: createHash("sha256").update(out).digest("hex"), ...(k < 3 ? { expected: JSON.parse(out) } : {}) };
  });
}

describe("backend content", () => {
  it("exercise library tags", () => {
    check("exercises.json", {
      kit_tools: KIT_TOOLS,
      exercises: LIB.map(({ id, title, bodyArea, goals, gmfcs, ages, tool, difficulty, conflicts }) => ({ id, title, body_area: bodyArea, goals, gmfcs, ages, tool, difficulty, conflicts })),
    });
  });

  it("intake questions", () => {
    check(
      "intake.json",
      STEPS.flatMap((s) =>
        s.questions.map((q) => ({
          id: q.id, kind: q.kind, options: q.options ?? null, required: q.required, max: q.max ?? null, exclusive: q.exclusive ?? null,
          show_if: q.showIf?.dep ?? null,
          step: s.id,
          // Steps the wizard hides without the health consent; `health` = section B answers (stored encrypted).
          health_step: !!s.health,
          health: /^P(9|1[0-7])(_|$)/.test(q.id),
        })),
      ),
    );
  });

  it("daily questions", () => {
    const text = (key: string) => ({ uz: intakeText.uz[key as keyof typeof intakeText.uz], ru: intakeText.ru[key as keyof typeof intakeText.ru], en: intakeText.en[key as keyof typeof intakeText.en] });
    const options = [2, 1, 0].map((value) => ({ value, label: text(`intake.ability.${value}`) }));
    check("daily.json", DAILY_QUESTIONS.map((q) => ({ id: q.id, updates: q.updates, text: text(`daily.${q.id}`), options })));
  });

  it("skill model parity cases", () => {
    const answers = [{}, { P23: 2, P24: 1, P26: 0, P19: 2, P30: 0, P32: 1, P18: 2, P20: 1, P21: 0 }, { P23: 0, P19: 1, P20: 2 }];
    const therapist = [{}, { P19: 0, P23: 2 }];
    const buckets: Bucket[] = ["not_yet", "with_help", "yes"];
    check("skill_cases.json", {
      area_of: AREA_OF,
      area_questions: AREA_QUESTIONS,
      start_from: START_FROM,
      // Games spec §3.1: difficulty from tier and step; old tries keep the world-level formula (`elo` below).
      difficulty: [1, 2, 3, 4].flatMap((tier) => [1, 2, 3].map((step) => ({ tier, step, d: difficulty(tier, step) }))),
      level_for: [-2.5, -1, 0, 0.4, 1.3, 2.2, 4].flatMap((theta) => [0.85, 0.75].map((p) => ({ theta, p, out: levelFor(theta, p, WORLD_GAMES.filter((g) => g.area === "attention")).activityId }))),
      elo_step: [-1, 0.8].flatMap((theta) => [[1, 1], [2, 3], [4, 3]].flatMap(([tier, step]) => [true, false].map((correct) => ({ theta, n: 3, tier, step, correct, out: elo(theta, 3, difficulty(tier, step), correct) })))),
      starting: answers.flatMap((parent) => therapist.flatMap((th) => AREAS.map((area) => ({ area, parent, therapist: th, theta: startingTheta(area, parent, th) })))),
      corrected: [-2, -1.5, -0.4, 0, 0.7, 1.5, 3].flatMap((theta) => buckets.map((bucket) => ({ theta, bucket, out: corrected(theta, bucket) }))),
      choose: [
        { theta: { access: 1, attention: -0.5, memory: 0.2, flexibility: -1, reasoning: -1, literacy: 0, numeracy: -3, speed: -0.5 }, upTo: 6 },
        { theta: { access: -1, attention: 2, memory: 0, flexibility: 0, reasoning: 0.5, literacy: 1.2, numeracy: 0, speed: 2 }, upTo: 20 },
      ].map(({ theta, upTo }) => {
        const unlocked = WORLD_GAMES.filter((g) => g.level <= upTo);
        return { theta, unlocked: unlocked.map((g) => g.activityId), out: chooseGames(theta as Record<Area, number>, unlocked).map((s) => ({ slot: s.slot, area: s.area ?? null, games: s.games.map((g) => g.activityId) })) };
      }),
      weekly: [
        { played: { find_same: "2026-09-01" }, today: "2026-10-01" },
        { played: { find_same: "2026-09-01", missing: "2026-09-28" }, today: "2026-10-01" },
        { played: { find_same: "2026-09-01", missing: "2026-09-28" }, today: "2026-10-06" },
      ].map(({ played, today }) => ({
        played, today,
        out: weeklyNew(WORLD_GAMES.filter((g) => g.level <= 4), new Map(Object.entries(played)) as Map<Game["kind"], string>, today).map((g) => g.activityId),
      })),
      // Games spec §3.2-3.3 (B83): tiers open by success, Seed is free, today's choice takes the open skill steps.
      open_tiers: [1, 2, 3, 4].flatMap((top) => [-1, 1, 1.1, 2.3, 3.5, 6].flatMap((theta) => [19, 20].map((clean) => ({ top, theta, clean, out: openTiers(top, theta, clean) })))),
      proven_tier: [[1, []], [1, [2]], [1, [2, 2]], [1, [1, 1, 3]], [1, [2, 3, 4, 4]], [1, [2, 3]], [2, [2, 2, 3]], [2, [3, 3, 1]], [4, [4, 4]]].map(([top, right]) => ({ top, right, out: provenTier(top as number, right as number[]) })),
      open_steps: TIER_CASES.map(({ top, pro }) => ({ top, pro, out: openSkillSteps(SKILL_STEPS, top, pro).map(stepKey) })),
      choose_skill: TIER_CASES.map(({ top, pro }, k) => {
        const theta = k % 2 ? { access: 0, attention: 2.5, memory: -1, flexibility: 0.3, reasoning: 1, literacy: 0, numeracy: 1.8, speed: 0 } : { access: 1, attention: -0.5, memory: 0.2, flexibility: -1, reasoning: -1, literacy: 0, numeracy: -3, speed: -0.5 };
        const unlocked = [...WORLD_GAMES.filter((g) => g.level <= 6), ...openSkillSteps(SKILL_STEPS, top, pro)];
        return { theta, top, pro, up_to: 6, out: chooseGames(theta as Record<Area, number>, unlocked).map((s) => ({ slot: s.slot, area: s.area ?? null, games: s.games.map(stepKey) })) };
      }),
      // B239: the level of an area's games, 1 to 10, and a level moved by hand.
      game_level: [-9, -2, -0.5, -0.4, 0, 0.3, 0.6, 1.1, 1.55, 2, 2.6, 3.1, 3.6, 4, 9].map((theta) => ({ theta, level: gameLevel(theta), ...stepFor(theta) })),
      level_theta: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => ({ level, theta: levelTheta(level) })),
      level_cap: [1, 2, 3, 4].flatMap((top) => [true, false].map((pro) => ({ top, pro, level: levelCap(top, pro) }))),
      played_level: [[-1, null], [0.4, null], [3, null], [0.4, 1], [0.4, 5], [0.4, 9], [3, 2]].flatMap(([theta, picked]) =>
        [1, 3].flatMap((top) => [true, false].map((pro) => ({ theta, picked, top, pro, level: playedLevel(theta as number, top, pro, picked === null ? null : levelTheta(picked)) }))),
      ),
      move_aim: [0, 7, 30].flatMap((since) => [true, false].map((correct) => ({ aim: 1.5, since, d: 0.5, correct, out: moveAim(1.5, since, 0.5, correct) }))),
      // Games spec §7 (B87): who gets Speed, its time windows, and a Speed try right only within its window.
      speed_open: SPEED_ACCESS.flatMap((access) => [[29, 0], [30, 0], [30, 2], [30, 3], [40, 3], [40, 4]].map(([tries, events]) => {
        const recent = Array.from({ length: tries }, (_, k) => k < events);
        const camel = access && { inputMode: access.input_mode, repeatLock: access.repeat_lock, releaseOk: access.release_ok };
        return { access, tries, events, out: speedOpen(camel, recent) };
      })),
      speed_window: [1, 2, 3, 4].flatMap((tier) => [1, 2, 3].map((step) => ({ tier, step, ms: speedWindow(tier, step) }))),
      speed_correct: [[true, 2999, 1, 1], [true, 3000, 1, 1], [true, 3001, 1, 1], [false, 500, 1, 1], [true, null, 2, 2], [true, 1767, 2, 2], [true, 1768, 2, 2], [true, 800, 4, 3], [true, 801, 4, 3], [true, 5000, null, null]].map(([correct, ms, tier, step]) => ({ correct, response_ms: ms, tier, step, out: speedCorrect(correct as boolean, ms as number | null, tier as number | null, step as number | null) })),
      // Games spec §8 (B89): the level people see, the week, "can do now", the 8-week line and the tree's best level.
      skill_level: [-9, -3, -2.99, -1.5, 0, 0.75, 1.5, 2.2, 4.5, 4.6, 9].flatMap((theta) => [9, 10].map((n) => ({ theta, n, level: skillLevel(theta), shown: shownLevel(theta, n) }))),
      week_start: ["2026-11-09T00:00:00Z", "2026-11-08T18:59:59Z", "2026-11-08T19:00:00Z", "2026-11-15T18:59:59.999Z", "2026-11-12T10:00:00+05:00", "2026-12-31T20:00:00Z"].map((ts) => ({ ts, out: weekStart(ts) })),
      top_step: TOP_STEP_CASES.map((tries) => ({ tries: tries.map((t) => ({ activity_id: t.activityId, tier: t.tier, step: t.step, correct: t.correct })), out: snakeRef(topStep(tries)) })),
      history: HISTORY_CASES.map(({ snaps, thisWeek, now }) => {
        const h = history(snaps, thisWeek);
        return {
          snaps: snaps.map((s) => ({ week_start: s.weekStart, theta: s.theta, n: s.n, top: snakeRef(s.top) })),
          this_week: thisWeek, now,
          weeks: h.weeks.map((w) => ({ week_start: w.weekStart, level: w.level })), before: snakeRef(h.before), best: bestLevel(snaps, now),
        };
      }),
      elo: [-1, 0, 0.8].flatMap((theta) => [0, 7, 40].flatMap((n) => [1, 6, 15].flatMap((level) => [true, false].map((correct) => ({ theta, n, level, correct, d: levelDifficulty(level), p: pCorrect(theta, levelDifficulty(level)), out: elo(theta, n, levelDifficulty(level), correct) }))))),
    });
  });

  // B239: which games the coming days hold once the levels are known.
  it("daily mix parity cases", () => {
    const some = { attention: 7, memory: 2, flexibility: 5, reasoning: 3, literacy: 8, numeracy: 4 };
    const same = { attention: 3, memory: 3, flexibility: 3, reasoning: 3, literacy: 3, numeracy: 3 };
    const five = { attention: 1, flexibility: 6, reasoning: 6, literacy: 2, numeracy: 10 };
    const cases: [goals: GoalKey[], levels: KnownLevels, perDay: number, from: number, onlyGoals: boolean][] = [
      [["hands", "sit", "communicate"], some, 1, 0, false], [["hands", "sit", "communicate"], some, 2, 3, false], [["communicate"], some, 3, 4, false],
      [["understand", "school"], some, 3, 0, false], [["understand", "school"], same, 2, 1, false], [["walk"], some, 2, 0, false], [["hands"], five, 1, 0, false],
      [["play_others", "eat", "memory"], five, 3, 2, false], [["literacy", "numeracy"], { memory: 2, literacy: 9, numeracy: 1 }, 2, 0, false], [["memory"], { memory: 2, literacy: 9 }, 2, 0, false],
      [["memory", "attention"], some, 2, 0, true], [["communicate"], some, 2, 5, true], [["hands"], some, 2, 0, true], [["hands", "numeracy"], same, 3, 0, true],
    ];
    const skills = (n: number, aim?: number) => Object.fromEntries(AREAS.map((a, i) => [a, { theta: i - 3, n: n + (i % 3), aim }])) as Record<Area, { theta: number; n: number; aim?: number }>;
    check("mix_cases.json", {
      area_games: AREA_GAMES,
      known: [[0, undefined], [1, undefined], [2, undefined], [3, undefined], [0, 1.2]].map(([n, aim]) => ({ n, aim: aim ?? null, out: knownLevels(skills(n!, aim)) })),
      mix: cases.map(([goals, levels, perDay, from, onlyGoals]) => {
        const goalGames = [...new Set(goals.flatMap((g) => GOAL_GAMES[g]))];
        const days = Array.from({ length: 12 }, (_, d) => Array.from({ length: perDay }, (_, k) => goalGames[(d * perDay + k) % goalGames.length]));
        return { days, from, goal_games: goalGames, levels, only_goals: onlyGoals, out: mixDays({ days, from, goalGames, levels, onlyGoals }) };
      }),
    });
  });

  it("games", () => {
    // One row per step (games spec §2.3).
    check("games.json", GAMES.map((g) => ({ activity_id: g.activityId, kind: g.kind, level: g.level, area: g.area, tier: g.tier, step: g.step, ...(g.needs ? { needs_area: g.needs.area, needs_tier: g.needs.tier } : {}) })));
  });

  it("regions and districts", () => {
    check("districts.json", REGIONS.map((r) => ({ id: r.id, districts: r.districts })));
    expect(districtsWithoutLabel()).toEqual([]); // Russian and English names for every district (B59)
  });
  it("roadmap parity cases", () => {
    check("roadmap_cases.json", { library: LIB, cases: roadmapCases() });
  });
});
