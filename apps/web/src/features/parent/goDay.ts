import { sel, type DB } from "@/lib/api";
import { localDate } from "@/lib/api/schema";

/** A tick for every task of plan day `on`: exercises first, then games, as on the day page. */
export function dayTicks(db: DB, childId: string, on: number): boolean[] {
  const d = sel.roadmap(db, childId)?.days[on];
  if (!d) return [];
  const tasks = sel.tasksDone(db, childId);
  const games = sel.gamesDone(db, childId);
  return [
    ...d.exercises.map((e) => tasks.some((x) => x.day === on && x.videoId === e.videoId)),
    ...d.games.map((_, i) => games.some((x) => x.day === on && x.index === i)),
  ];
}

/** Today's plan day with its ticks; null: no day to show. */
export function goDay(db: DB, childId: string) {
  if (sel.parts(db, childId, ["plan"]) !== "here") return null;
  const plan = sel.roadmap(db, childId);
  const today = localDate();
  const on = plan ? sel.planDayOn(db, childId, today) : null;
  const free = sel.freeDays(db, childId);
  if (!plan || typeof on !== "number" || !plan.days[on] || (free !== null && on >= free)) return null;
  const items = dayTicks(db, childId, on);
  if (items.length === 0) return null;
  return { d: plan.days[on], on, today, items, done: items.filter(Boolean).length };
}