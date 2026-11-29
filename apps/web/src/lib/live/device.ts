"use client";

import { LEVEL_BY_ID, levelComplete } from "@/content/levels";
import type { LevelProgress } from "@/lib/types";
import { persisted } from "@/lib/store";

/**
 * B126: child play in live mode keeps on this device what the server does not store: the theme world's progress,
 * coins, stars and the cloud shop. These are only for fun (never a score a parent reads, rule 1); the tries, the game
 * time and the day's done marks go to the server. One record per child; a pseudonymous id and no personal data.
 */
export interface DevicePlay {
  progress: LevelProgress[];
  coins: number;
  stars: number;
  owned: string[];
  equipped: { hat?: string; color?: string; bg?: string };
  /** Today's game time on the server (its 20-minute limit), as the last game session answered. */
  played: { date: string; seconds: number };
  /** The open game session on the server (POST /children/{id}/game-sessions). */
  session: { id: string; seconds: number } | null;
}

const fresh = (): DevicePlay => ({ progress: [], coins: 0, stars: 0, owned: [], equipped: {}, played: { date: "", seconds: 0 }, session: null });

export const devicePlay = persisted<Record<string, DevicePlay>>("fk_live_play", {});

export const playOf = (childId: string): DevicePlay => ({ ...fresh(), ...devicePlay.get()[childId] });

export function updatePlay(childId: string, change: (p: DevicePlay) => void) {
  devicePlay.set((all) => {
    const p = structuredClone(playOf(childId));
    change(p);
    return { ...all, [childId]: p };
  });
}

/** The theme world's reward rule, the same as the demo's (lib/api/play.ts completeActivity). */
export function rewardFor(childId: string, levelId: string, activityId: string) {
  const level = LEVEL_BY_ID[levelId];
  let result = { coins: 0, stars: 0, levelDone: false, first: false };
  updatePlay(childId, (p) => {
    let row = p.progress.find((x) => x.levelId === levelId);
    if (!row) p.progress.push((row = { childId, levelId, completed: [], stars: 0 }));
    const first = !row.completed.includes(activityId);
    const wasDone = levelComplete(level, row.completed);
    if (first) row.completed.push(activityId);
    const levelDone = !wasDone && levelComplete(level, row.completed);
    const stars = first ? 3 : 1;
    const coins = (first ? 5 : 2) + (levelDone ? 10 : 0);
    row.stars += stars;
    p.coins += coins;
    p.stars += stars;
    result = { coins, stars, levelDone, first };
  });
  return result;
}
