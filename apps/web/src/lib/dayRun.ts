// The one-button day (B233): "Start the day" leads through the exercises, then child mode plays the day's games one
// after another and ends with "That's it for today". And the starting test that takes the games' place on the first
// day: a few short questions in each area find the step that is neither too easy nor too hard.

import { localDate } from "@/lib/api/schema";
import type { SkillKind } from "@/lib/games";
import type { Area } from "@/lib/skill";

/** This tab's note for child mode: one planned game's query (B128) or a whole day's run. */
export const PLANNED_KEY = "fk_planned_game";

/** What the parent left out today, in this tab only: exercises by id, and "check" for the touch check. */
const skipKey = (childId: string) => `fk_day_skip:${childId}:${localDate()}`;
export function skippedToday(childId: string): string[] {
  try {
    return (sessionStorage.getItem(skipKey(childId)) ?? "").split(",").filter(Boolean);
  } catch {
    return [];
  }
}
export function skipToday(childId: string, what: string) {
  try {
    sessionStorage.setItem(skipKey(childId), [...skippedToday(childId), what].join(","));
  } catch {
    /* blocked storage: it is offered again */
  }
}

/** The games of a day still to play. `index`: the game's place in the plan day, for its tick. */
export interface DayRun {
  day: number;
  date: string;
  games: { kind: string; index: number }[];
}

/** For sessionStorage, next to a single planned game's query (PLANNED_KEY), so a reload goes on where it was. */
export const runQuery = (r: DayRun) => `run=${r.games.map((g) => `${g.kind}.${g.index}`).join(",")}&day=${r.day}&date=${r.date}`;

export function parseRun(query: string): DayRun | undefined {
  const q = new URLSearchParams(query);
  const run = q.get("run");
  const day = Number(q.get("day"));
  const date = q.get("date") ?? "";
  if (run === null || !Number.isInteger(day) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const games = run
    .split(",")
    .map((x) => x.split("."))
    .filter(([kind, i]) => kind && /^\d+$/.test(i ?? ""))
    .map(([kind, i]) => ({ kind, index: Number(i) }));
  return { day, date, games };
}

// ---------------------------------------------------------------- the starting test

/** One game per area, all of single questions, in the order they are played. Speed opens later (games spec §7.1). */
export const TEST_GAMES: { area: Area; kind: SkillKind }[] = [
  { area: "attention", kind: "odd_one_out" },
  { area: "memory", kind: "missing" },
  { area: "numeracy", kind: "count" },
  { area: "reasoning", kind: "next_pattern" },
  { area: "literacy", kind: "listen_pick" },
  { area: "flexibility", kind: "opposite" },
];
/** Questions per area. */
export const TEST_ROUNDS = 4;
/** An area with fewer clean tries than this has no level of its own yet. */
const KNOWN_TRIES = 3;
/** This many areas tested is a whole session: the test then stands for the day's games. */
export const TEST_IS_THE_DAY = 3;

/** The areas still to test. Stopped half-way, the test goes on with the areas it has not reached. */
export const testAreas = (skills: Record<Area, { n: number }>) => TEST_GAMES.filter((g) => skills[g.area].n < KNOWN_TRIES);

const JUMPS = [3, 2, 1];
/** The step after question `round` (from 0): up after a right first go, down after a miss, in shrinking jumps. */
export const nextStep = (step: number, right: boolean, round: number, last: number) =>
  Math.max(0, Math.min(last, step + (right ? 1 : -1) * (JUMPS[round] ?? 1)));
