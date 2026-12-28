"use client";

import { createContext, useContext } from "react";
import { DEFAULT_PROFILE } from "@/lib/adaptive";
import { sfx, speak } from "@/lib/audio";
import type { Lang } from "@/lib/i18n";
import type { AccessMode, AdaptiveProfile, ChildSupport, InteractionEvent } from "@/lib/types";

export type PlayEvent = Omit<InteractionEvent, "sessionId" | "t"> & {
  /** Kept as an event, but not as a try: it moves no skill level (the starting test, after a miss). */
  practice?: boolean;
};

/** Everything an activity engine needs from the child shell. Engines only take `{activity, onDone}` as props. */
export interface PlayCtx {
  childName: string;
  profile: AdaptiveProfile;
  access: AccessMode;
  /** Adult-chosen access settings (hover time, scanning). */
  support?: ChildSupport;
  /** Language of words/letters being learned. */
  learnLang: Lang;
  /** Language of instructions, mascot lines and AAC. */
  uiLang: Lang;
  levelId?: string;
  activityId?: string;
  /** Telemetry → batched to POST /sessions/{id}/events. */
  emit(e: PlayEvent): void;
  /** The child's own Cloudy: his hat and colour from the shop. */
  him?: { hat?: string; tint?: string };
  /** The sound of an answer. "try" is the gentle, never-negative response to a miss. */
  react(kind: "success" | "try"): void;
  say(text: string, lang?: Lang, queue?: boolean): void;
  /** Shared across all targets for debounce. */
  lastAccept: { current: number | null };
  /** Every press the input layer accepted (select or hold), and how it came: touch, mouse, keyboard or switch. */
  onAccept?(pointerType: InteractionEvent["pointerType"]): void;
}

const demoLastAccept = { current: null as number | null };

/** Used outside the child shell (e.g. marketing demo): no data is stored. */
export const DEMO_PLAY: PlayCtx = {
  childName: "",
  profile: DEFAULT_PROFILE,
  access: "touch",
  learnLang: "uz",
  uiLang: "uz",
  emit: () => {},
  react: (k) => sfx(k === "success" ? "success" : "soft"),
  // B153: keep `queue`, or a word said after its instruction (Listen and find) cuts the instruction off, and Chrome
  // often drops an utterance spoken straight after a cancel: the word was not heard at all.
  say: (text, lang = "uz", queue = false) => speak(text, lang, queue),
  lastAccept: demoLastAccept,
};

export const PlayContext = createContext<PlayCtx>(DEMO_PLAY);

/** Records an accepted press for the shared debounce window (kept outside components for the React compiler). */
export function markAccept(ctx: PlayCtx) {
  ctx.lastAccept.current = performance.now();
}
export const usePlay = () => useContext(PlayContext);
