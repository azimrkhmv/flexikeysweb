import { Q_BY_ID, quickCheckDefaults, quickVisible, upgrade, type QAnswer, type QAnswers } from "@/content/questionnaire";
import { sel, type DB } from "@/lib/api";

export const today = () => new Date().toISOString().slice(0, 10);
export const unanswered = (v: QAnswer) => v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
export const CONSENT = "health_consent";

/** The screens of the quick start: one per question, the Quick check as one, and the health consent before the first
 *  health question (it is required, so nothing after it opens before the parent agrees; the count stays the same). */
export function quickScreens(answers: QAnswers, health: boolean): string[][] {
  const screens: string[][] = [];
  for (const id of quickVisible(answers, today())) {
    if (Q_BY_ID[id].controls) {
      const qc = screens.find((s) => Q_BY_ID[s[0]]?.controls);
      if (qc) qc.push(id);
      else screens.push([id]);
    } else screens.push([id]);
  }
  if (!health) screens.splice(screens.findIndex((s) => Q_BY_ID[s[0]].health), 0, [CONSENT]);
  return screens;
}

/** Where the parent goes on: the first screen still open, or the last one. */
export const firstOpen = (screens: string[][], answers: QAnswers) => screens.find((s) => s[0] === CONSENT || s.some((id) => unanswered(answers[id]))) ?? screens.at(-1)!;

/** B258: a quick start that was stopped half way: how many screens it has and how many are left. Null: another
 *  questionnaire, not begun, or its answers are not here yet. */
export function quickLeft(db: DB, childId: string): { left: number; total: number } | null {
  const round = sel.intakeRound(db, childId);
  if (!round || round.completedAt || (round.questionnaire ?? "p41") === "p41") return null;
  if (sel.parts(db, childId, ["answers", "consents"]) !== "here") return null;
  const answers = quickCheckDefaults(upgrade(sel.intakeAnswers(db, childId, round.round)));
  const screens = quickScreens(answers, sel.hasConsent(db, childId, "health"));
  return { left: screens.length - screens.indexOf(firstOpen(screens, answers)), total: screens.length };
}
