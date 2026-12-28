import { describe, expect, it } from "vitest";
import { SKILL_GAMES } from "@/content/skillGames";
import { AREA_GAMES, halves, KINDS, knownLevels, mixDays, type MixInput } from "./mix";
import { GOAL_GAMES } from "./roadmap";
import { AREA_OF, AREAS, levelTheta, type Area } from "./skill";
import type { GameKind, GoalKey } from "./types";

// B239: once the child's levels are known, the coming days mix areas to practise with areas that go well.

const LEVELS = { attention: 7, memory: 2, flexibility: 5, reasoning: 3, literacy: 8, numeracy: 4 };
const PRACTICE: Area[] = ["memory", "reasoning", "numeracy"];
const goalGames = (...goals: GoalKey[]) => [...new Set(goals.flatMap((g) => GOAL_GAMES[g]))];
const plan = (perDay: number, days = 28) => Array.from({ length: days }, () => Array.from({ length: perDay }, () => "find_same"));
const mix = (over: Partial<MixInput> = {}) => mixDays({ days: plan(2), from: 0, goalGames: goalGames("communicate"), levels: LEVELS, onlyGoals: false, ...over });
const area = (kind: string) => AREA_OF[kind as GameKind];
const count = (kinds: string[], of: (kind: string) => boolean) => kinds.filter(of).length;

describe("the day's mix of games", () => {
  it.each([1, 2, 3])("with %i games a day, half practise the lowest areas and half come from the strongest", (perDay) => {
    const all = mix({ days: plan(perDay) }).flat();
    expect(all).toHaveLength(28 * perDay);
    const practice = count(all, (k) => PRACTICE.includes(area(k)));
    expect(Math.abs(practice - all.length / 2)).toBeLessThanOrEqual(1);
    // Every known area comes, the weakest the most of its half; "communicate" is about language, a strong area here.
    for (const a of Object.keys(LEVELS)) expect(count(all, (k) => area(k) === a)).toBeGreaterThan(0);
    expect(count(all, (k) => area(k) === "memory")).toBeGreaterThan(count(all, (k) => area(k) === "reasoning"));
    expect(count(all, (k) => area(k) === "literacy")).toBeGreaterThan(count(all, (k) => area(k) === "attention"));
  });

  it("ends a day with something the child is good at, and never gives the same game twice in a day", () => {
    for (const day of [...mix(), ...mix({ days: plan(3) })]) {
      expect(PRACTICE).not.toContain(area(day.at(-1)!));
      expect(new Set(day).size).toBe(day.length);
    }
  });

  it("changes the game of an area each time, among three", () => {
    const memory = mix().flat().filter((k) => area(k) === "memory");
    memory.slice(1).forEach((k, i) => expect(k).not.toBe(memory[i]));
    expect(new Set(memory)).toEqual(new Set(AREA_GAMES.memory));
  });

  it("keeps the days that are over and today, and going on from there gives the same days again", () => {
    const first = mix();
    expect(mixDays({ days: first, from: 5, goalGames: goalGames("communicate"), levels: LEVELS, onlyGoals: false })).toEqual(first);
    const old = plan(2);
    const later = mix({ days: old, from: 5 });
    expect(later.slice(0, 5)).toEqual(old.slice(0, 5));
    expect(later.slice(5)).not.toEqual(old.slice(5));
  });

  it("the family's goals come first in each half, and their games before the others", () => {
    expect(halves(LEVELS, goalGames("communicate"), false)).toEqual({ practice: ["memory", "reasoning", "numeracy"], strong: ["literacy", "attention", "flexibility"] });
    expect(halves(LEVELS, goalGames("numeracy", "sit"), false)).toEqual({ practice: ["numeracy", "memory", "reasoning"], strong: ["attention", "literacy", "flexibility"] });
    const literacy = new Set(mix().flat().filter((k) => area(k) === "literacy"));
    expect(literacy).toEqual(new Set(["listen_pick", "sentence", "do_what_i_say"])); // two from the goal, one more
  });

  it("games for the hands keep their share of the goals, up to half", () => {
    const share = (...goals: GoalKey[]) => count(mix({ goalGames: goalGames(...goals) }).flat(), (k) => area(k) === "access") / 56;
    expect(share("hands")).toBe(0.5);
    expect(share("hands", "sit", "communicate")).toBeCloseTo(3 / 7, 1);
    expect(share("memory")).toBe(0);
  });

  it("a therapist's goals: only their games", () => {
    const goals = goalGames("memory", "attention");
    const all = mix({ goalGames: goals, onlyGoals: true }).flat();
    expect(all.every((k) => goals.includes(k as GameKind))).toBe(true);
    expect(count(all, (k) => area(k) === "memory")).toBe(28);
    // Only the hands: there is nothing to mix, so the plan stays.
    expect(mix({ goalGames: goalGames("hands"), onlyGoals: true })).toEqual(plan(2));
  });

  it("changes nothing until three areas are known", () => {
    expect(mix({ levels: { memory: 2, literacy: 8 } })).toEqual(plan(2));
    expect(mix({ levels: { memory: 2, literacy: 8, attention: 4 } })).not.toEqual(plan(2));
  });

  it("an area is known after three clean tries, or when an adult picked its level; speed never is", () => {
    const skills = Object.fromEntries(AREAS.map((a) => [a, { theta: 0, n: 0 }])) as Record<Area, { theta: number; n: number; aim?: number }>;
    skills.memory = { theta: levelTheta(6), n: 3 };
    skills.literacy = { theta: 0, n: 2 };
    skills.numeracy = { theta: 0, n: 0, aim: levelTheta(9) };
    skills.speed = { theta: 1, n: 50 };
    expect(knownLevels(skills)).toEqual({ memory: 6, numeracy: 9 });
  });

  it("every area's games are its own and can be played at every level", () => {
    for (const [a, kinds] of Object.entries(AREA_GAMES)) {
      expect(kinds).toHaveLength(KINDS);
      for (const k of kinds) expect([area(k), SKILL_GAMES.find((g) => g.kind === k)?.steps.length], k).toEqual([a, 12]);
    }
  });
});
