"use client";

import { useEffect, useState } from "react";
import type { MascotMood } from "@/lib/types";
import type { CloudyAct } from "./Mascot";

/**
 * What Cloudy does by himself while nobody presses anything (B240): he rests, and every few seconds he plays a small
 * trick. After about a minute alone he falls asleep; any touch or key wakes him with a jump. Never used inside a game:
 * there he only reacts. Off with "Cloudy moves: Off", a calm screen or reduced motion (`on` false: he only rests).
 */
interface Trick {
  mood: MascotMood;
  act: CloudyAct;
  ms: number;
}
const REST: Trick = { mood: "calm", act: "idle", ms: 4600 };
const TRICKS: Trick[] = [
  { mood: "wave", act: "wave", ms: 2800 },
  { mood: "curious", act: "peek", ms: 2600 },
  { mood: "happy", act: "hop", ms: 1500 },
  { mood: "happy", act: "spin", ms: 1400 },
  { mood: "happy", act: "dance", ms: 3200 },
];
const ASLEEP: Trick = { mood: "sleepy", act: "sleep", ms: Infinity };
const AWAKE: Trick = { mood: "happy", act: "hop", ms: 1500 };
/** Two rounds of all tricks, then he sleeps. */
const TIRED = TRICKS.length * 2;

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useAntics(on = true): { mood: MascotMood; act: CloudyAct } {
  // Even steps: he rests. Odd steps: a trick. `woken`: the first step after he was asleep.
  const [at, setAt] = useState({ step: 0, woken: false });
  const now = at.woken ? AWAKE : at.step >= TIRED * 2 ? ASLEEP : at.step % 2 ? TRICKS[((at.step - 1) / 2) % TRICKS.length] : REST;
  const asleep = now === ASLEEP;
  const { ms } = now;
  useEffect(() => {
    if (!on || reduced() || asleep) return;
    const id = setTimeout(() => setAt((a) => (a.woken ? { step: 0, woken: false } : { step: a.step + 1, woken: false })), ms);
    return () => clearTimeout(id);
  }, [on, asleep, ms, at.step]);
  useEffect(() => {
    if (!on) return;
    const wake = () => setAt((a) => (a.step >= TIRED * 2 ? { step: 0, woken: true } : a));
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [on]);
  return on ? now : REST;
}
