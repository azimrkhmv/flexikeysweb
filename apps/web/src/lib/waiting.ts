// B169 (2.5): how a wait is shown. Kept apart from the component so it is tested with fake timers.

/** After this long a wait says "Still loading…" and offers "Reload". */
export const SLOW_MS = 8_000;
/** After this long it also offers the way to the home page. */
export const HOME_MS = 20_000;

export type WaitStage = "wait" | "slow" | "home";

/** Tells when a wait that starts now becomes slow, and when it needs a way out. Returns the stop (the wait is over). */
export function watchWait(onStage: (stage: Exclude<WaitStage, "wait">) => void): () => void {
  const timers = [setTimeout(() => onStage("slow"), SLOW_MS), setTimeout(() => onStage("home"), HOME_MS)];
  return () => timers.forEach(clearTimeout);
}
