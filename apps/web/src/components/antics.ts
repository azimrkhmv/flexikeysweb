"use client";

import { useEffect, useState } from "react";
import type { CloudyAct } from "./CloudyActs";
import type { SoftFace } from "./CloudySoft";

/**
 * What Cloudy does by himself while nobody presses anything (B240): he rests, and every few seconds he plays a small
 * trick. After about a minute alone he falls asleep; any touch or key wakes him: he stretches, then he jumps. Inside a
 * game he only reacts (features/play/cloudyWatch.ts). Off with "Cloudy moves: Off", a calm screen or reduced motion.
 */
export interface Step {
  act: CloudyAct;
  face: SoftFace;
  ms: number;
}
/** Each act with its face, and how long it lasts (whole turns of its animation in globals.css). */
export const STEPS = Object.fromEntries(
  (
    [
      ["idle", "calm", 4200], ["hop", "glad", 1440], ["cheer", "glad", 4400], ["dance", "glad", 3200], ["spin", "glad", 1300],
      ["wave", "calm", 2800], ["think", "thinking", 3600], ["peek", "curious", 2600], ["point", "calm", 3000], ["sleep", "sleepy", Infinity],
      ["clap", "glad", 1680], ["yes", "wink", 1200], ["hide", "calm", 1800], ["stretch", "sleepy", 1800], ["rain", "wow", 3400],
      ["bloom", "glad", 1800], ["rainbow", "glad", 3800], ["juggle", "glad", 3600], ["bubbles", "wow", 3600],
    ] as const
  ).map(([act, face, ms]) => [act, { act, face, ms }]),
) as Record<CloudyAct, Step>;
const S = STEPS;
export const REST = S.idle;
export const WAKE = [S.stretch, S.hop];
/** The four big ones: he makes a rainbow, juggles stars, rains on a flower, dances. */
export const BIG = [[S.rainbow], [S.juggle], [S.rain, S.bloom], [S.dance]];
const TRICKS = [[S.peek], BIG[2], [S.spin], BIG[0], [S.hide, S.hop], [S.bubbles], BIG[3], BIG[1]];
/** The end of the whole day: everything he can do for joy, one after another. */
export const PARTY: Step[] = [S.cheer, S.rainbow, S.dance, S.juggle, { act: "idle", face: "glad", ms: Infinity }];

interface At {
  steps: readonly Step[];
  i: number;
  /** All his tricks are in it: after them he sleeps. */
  round?: boolean;
}
const HELLO: At = { steps: [REST, S.wave], i: 0 };
const SLEEP: At = { steps: [S.sleep], i: 0 };
const AWAKE: At = { steps: [...WAKE, REST], i: 0 };

/** The step after this one. First he waves; then comes every trick once, from a random one on; then he sleeps. */
export function onward(at: At, dice: () => number = Math.random): At {
  if (at.i + 1 < at.steps.length) return { ...at, i: at.i + 1 };
  if (at.round) return SLEEP;
  const from = Math.floor(dice() * TRICKS.length);
  return { steps: TRICKS.flatMap((_, k) => [REST, ...TRICKS[(from + k) % TRICKS.length]]), i: 0, round: true };
}

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `hello`: he waves at once, without a rest before it. */
export function useAntics(on = true, hello = false): Step {
  const start = { ...HELLO, i: hello ? 1 : 0 };
  const [at, setAt] = useState<At>(start);
  const now = at.steps[at.i];
  const asleep = now === S.sleep;
  useEffect(() => {
    if (!on || asleep || reduced()) return;
    const id = setTimeout(() => setAt((a) => onward(a)), now.ms);
    return () => clearTimeout(id);
  }, [on, asleep, at, now.ms]);
  useEffect(() => {
    if (!on || !asleep) return;
    const wake = () => setAt(AWAKE);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [on, asleep]);
  return on ? now : start.steps[start.i];
}

/** Plays these steps one after another and stays at the last one. `on` false: he stays at the first. */
export function useSteps(steps: readonly Step[], on = true): Step {
  const [i, setI] = useState(0);
  const now = steps[Math.min(i, steps.length - 1)];
  useEffect(() => {
    if (!on || i + 1 >= steps.length) return;
    const id = setTimeout(() => setI(i + 1), now.ms);
    return () => clearTimeout(id);
  }, [on, i, steps, now.ms]);
  return now;
}
