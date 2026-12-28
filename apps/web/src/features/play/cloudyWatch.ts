"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { BIG, REST, STEPS, WAKE, type Step } from "@/components/antics";

/**
 * Cloudy beside a game (B240). He is glad with the child: briefly after a right answer, and after every third one in a
 * row he does something big. After a miss he only looks curious, so nothing about him ever says "wrong" (rule 7). While
 * nothing happens he thinks along, later he points to the board, and after two minutes he falls asleep.
 *
 * What he does is kept here and not in the frame of the game: most games draw a new frame for every round, and he goes
 * on across it.
 */
export type Told =
  | "yes"
  | "try"
  /** The end of a game that says nothing about its single answers (the speed games). */
  | "over"
  /** A step of "Watch how to play": look here. */
  | "look";

const S = STEPS;
const SMALL = [[S.hop], [S.clap], [S.yes], [S.spin]];
/** Whose turn it is, over all games: two games one after another do not begin with the same joy. */
const turn = { small: 0, big: 0 };
/** `row`: right answers one after another, this one too. */
export const joy = (row: number, at = turn): readonly Step[] => (row % 3 ? SMALL[at.small++ % SMALL.length] : BIG[at.big++ % BIG.length]);

const CURIOUS: readonly Step[] = [{ ...S.peek, ms: 2200 }];
const LOOK: readonly Step[] = [{ ...S.point, ms: 2250 }];
/** What he does after so many seconds without a touch. A child may need long to begin a movement: he never hurries. */
const WAITS: [from: number, step: Step][] = [[10, S.think], [24, S.point], [48, S.peek], [75, S.think], [98, S.point]];
const SLEEPY_AFTER = 130;
export const whileWaiting = (s: number): Step | undefined => (s >= SLEEPY_AFTER ? S.sleep : WAITS.find(([from, step]) => s >= from && s < from + step.ms / 1000)?.[1]);

/** `now`: what he does since `since`; `rest`: what comes after it. */
let now = REST;
let since = 0;
let rest: readonly Step[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let row = 0;
let touched = 0;
let how: { still?: boolean; calm?: boolean } = {};
const eyes = new Set<() => void>();

function set(step: Step) {
  if (step === now) return;
  now = step;
  since = performance.now();
  eyes.forEach((look) => look());
}
function play([first, ...after]: readonly Step[]) {
  clearTimeout(timer);
  timer = undefined;
  rest = after;
  if (!first) return set(REST);
  set(first);
  timer = setTimeout(() => play(rest), first.ms);
}
export function tellCloudy(what: Told) {
  row = what === "yes" ? row + 1 : what === "try" ? 0 : row;
  touched = performance.now();
  if (!eyes.size) return;
  const steps = what === "yes" ? joy(row) : what === "over" ? joy(1) : what === "try" ? CURIOUS : LOOK;
  // A calm screen: only his face changes, and nothing appears round him.
  play(how.calm ? [{ act: "idle", face: steps[0].face === "wow" ? "glad" : steps[0].face, ms: 1800 }] : steps);
}
function wait() {
  if (timer || how.still || how.calm) return;
  set(whileWaiting((performance.now() - touched) / 1000) ?? REST);
}
function touch() {
  touched = performance.now();
  if (now === S.sleep) play(WAKE);
  else if (!timer) set(REST);
}

let ticks: ReturnType<typeof setInterval> | undefined;
function watch(look: () => void) {
  eyes.add(look);
  if (!ticks) {
    touched = performance.now();
    ticks = setInterval(wait, 1000);
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);
  }
  return () => {
    eyes.delete(look);
    // The next round's frame comes in the same moment. Nobody there after it: the game is over.
    setTimeout(() => {
      if (eyes.size || !ticks) return;
      clearInterval(ticks);
      ticks = undefined;
      play([]);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    }, 0);
  };
}

/** `still`: a game for quick eyes: he waits without moving. `calm`: a calm screen. The ref goes on his element. */
export function useCloudyWatch({ still, calm }: { still?: boolean; calm?: boolean }) {
  const him = useRef<HTMLSpanElement>(null);
  const step = useSyncExternalStore(watch, () => now, () => REST);
  useEffect(() => {
    how = { still, calm };
  }, [still, calm]);
  // Drawn anew in the middle of a movement (the next round's frame): it goes on from there.
  useLayoutEffect(() => {
    const ms = performance.now() - since;
    him.current?.getAnimations?.({ subtree: true }).forEach((a) => (a.currentTime = ms));
  }, []);
  return { him, act: step.act, face: step.face };
}
