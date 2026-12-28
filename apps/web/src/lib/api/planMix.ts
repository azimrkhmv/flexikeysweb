// The daily mix in the demo data (B239), as the server does it (apps/api/app/modules/plans/service.py `mix_coming_days`).

import { knownLevels, mixDays } from "../mix";
import type { GameKind } from "../types";
import { localDate, type DB } from "./schema";
import { sel } from "./selectors";

/**
 * The child's levels moved: the games of the days still to come may change. Today stays as it is, also while it is being
 * played. `fresh`: the plan was made just now, so all of its days.
 */
export function mixPlan(db: DB, childId: string, fresh = false) {
  const current = sel.roadmap(db, childId);
  const at = db.roadmaps.findIndex((r) => r.id === current?.id); // `sel.roadmap` leaves exercises out: change the stored one
  const from = fresh ? 0 : sel.planDates(db, childId).findIndex((d) => d > localDate());
  if (at < 0 || from < 0) return;
  const plan = db.roadmaps[at];
  const mixed = mixDays({
    days: plan.days.map((d) => d.games.map((g) => g.kind)),
    from,
    goalGames: plan.reasons.filter((r) => r.slot === "game").map((r) => r.ref),
    levels: knownLevels(sel.skills(db, childId)),
    onlyGoals: !!sel.therapistInput(db, childId)?.goals.length,
  });
  // A new object: the plan is the key of a cache (selectors.ts `withVideos`).
  db.roadmaps[at] = { ...plan, days: plan.days.map((d, k) => ({ ...d, games: d.games.map((g, j) => ({ ...g, kind: mixed[k][j] as GameKind })) })) };
}
