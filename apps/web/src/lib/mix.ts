// The games of the coming days, once the child's levels are known (B239). The family's goals choose the plan's games
// (roadmap.ts); this decides which game comes when, by what the child can do now: about half of the games practise the
// areas with the lowest levels, about half come from the strongest ones, and a day ends with something the child is
// good at. Fixed rules, no AI and no chance: the same levels give the same days. The server does exactly the same
// (apps/api/app/modules/plans/mix.py; the shared cases are content/backend/mix_cases.json).

import { aimOf, AREA_OF, gameLevel, SHOWN_AREAS, type Area, type LevelAim } from "./skill";
import type { GameKind } from "./types";

/** An area is known after this many clean tries, or once an adult picked its level. */
export const KNOWN_TRIES = 3;
/** With fewer known areas there is little to compare: the plan stays as the goals made it. */
export const MIN_AREAS = 3;
/** Different games of one area: enough for a change, few enough for the child to get to know them. */
export const KINDS = 3;

/** Speed is left out: it is open to some children only, and never planned (games spec §7.1). */
const MIXED = SHOWN_AREAS.filter((a) => a !== "speed");
type MixedArea = Exclude<(typeof SHOWN_AREAS)[number], "speed">;

/**
 * What an area brings when the goals name fewer than three of its games: first the one the child knows from the starting
 * test, then two that need only single presses and no reading.
 */
export const AREA_GAMES: Record<MixedArea, readonly GameKind[]> = {
  attention: ["odd_one_out", "find_same", "scene"],
  memory: ["missing", "card_pairs", "sequence"],
  flexibility: ["opposite", "sort", "switch_sort"],
  reasoning: ["next_pattern", "shadow_match", "puzzle"],
  literacy: ["listen_pick", "do_what_i_say", "rhyme"],
  numeracy: ["count", "more_less", "number_line"],
};

/** Whose turn it is in a half with one, two or three areas: the first area gets every second turn of three. */
const TURNS = [[], [0], [0, 1], [0, 1, 0, 2]];

export type KnownLevels = Partial<Record<Area, number>>;
/** The game level (1–10) of every area that is known. */
export const knownLevels = (skills: Record<Area, { theta: number; n: number } & LevelAim>): KnownLevels =>
  Object.fromEntries(MIXED.filter((a) => skills[a].n >= KNOWN_TRIES || skills[a].aim != null).map((a) => [a, gameLevel(aimOf(skills[a]))]));

const areaOf = (kind: string) => AREA_OF[kind as GameKind] as Area | undefined;

/** The areas to practise and the strong ones, each in the order of their turns: an area of a goal comes before the others. */
export function halves(levels: KnownLevels, goalGames: readonly string[], onlyGoals: boolean): { practice: MixedArea[]; strong: MixedArea[] } {
  const known = MIXED.filter((a) => levels[a] !== undefined);
  if (known.length < MIN_AREAS) return { practice: [], strong: [] };
  const wanted = new Set(goalGames.map(areaOf));
  const byLevel = known.filter((a) => !onlyGoals || wanted.has(a)).sort((a, b) => levels[a]! - levels[b]!); // equal: the usual order
  const cut = Math.ceil(byLevel.length / 2);
  const goalsFirst = (areas: MixedArea[]) => [...areas.filter((a) => wanted.has(a)), ...areas.filter((a) => !wanted.has(a))];
  return { practice: goalsFirst(byLevel.slice(0, cut)), strong: goalsFirst(byLevel.slice(cut).reverse()) };
}

export interface MixInput {
  /** The kinds of game of every plan day. The days before `from` stay as they are; they say what was played last. */
  days: readonly (readonly string[])[];
  from: number;
  /** The games of the plan's goals, the most important goal first (the plan's reasons). */
  goalGames: readonly string[];
  levels: KnownLevels;
  /** A therapist set the goals: only their games (product rule 4). */
  onlyGoals: boolean;
}

/**
 * The same days with the games from `from` on chosen again. Games for the hands and the way (no area, no level) keep their
 * share of the goals, up to half; the other places go in turn to an area to practise and to a strong one. Within an area
 * the game that was not played for the longest time comes next.
 */
export function mixDays({ days, from, goalGames, levels, onlyGoals }: MixInput): string[][] {
  const { practice, strong } = halves(levels, goalGames, onlyGoals);
  if (!practice.length) return days.map((d) => [...d]);
  const games = (area: MixedArea) => {
    const own = goalGames.filter((k) => areaOf(k) === area);
    return onlyGoals || own.length >= KINDS ? own : [...new Set([...own, ...AREA_GAMES[area]])].slice(0, KINDS);
  };
  const hand = goalGames.filter((k) => areaOf(k) === "access");
  const [part, whole] = 2 * hand.length > goalGames.length ? [1, 2] : [hand.length, Math.max(1, goalGames.length)];
  /** How many of the first `i` places are for the hands: spread evenly. */
  const hands = (i: number) => Math.floor((i * part) / whole);

  const last = new Map<string, number>();
  let i = 0;
  return days.map((day, d) => {
    if (d < from) {
      for (const kind of day) last.set(kind, i++);
      return [...day];
    }
    const picks = day.map(() => {
      const forHands = hands(i + 1) > hands(i);
      const turn = i - hands(i);
      const half = turn % 2 && strong.length ? strong : practice;
      const order = TURNS[half.length];
      const from_ = forHands ? hand : games(half[order[Math.floor(turn / 2) % order.length]]);
      const kind = from_.reduce((best, k) => ((last.get(k) ?? -1) < (last.get(best) ?? -1) ? k : best));
      last.set(kind, i++);
      return { kind, place: forHands ? 0 : half === practice ? 1 : 2 };
    });
    // The hands first, then practice, and last something the child is good at.
    return picks.sort((a, b) => a.place - b.place).map((p) => p.kind);
  });
}
