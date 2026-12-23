// The offer (B114, Update 4 spec 5.1). Change the numbers here only: the landing page, Account → Plan, the reminder
// and the admin pages all read them. The free days are the first days of Pro (B216, Bekzod, 22 Dec 2026): the server
// starts them when sign-up is finished and says when they end (`trialEndsAt`). After them the family is on Free, with
// a reminder (TASKS.md Q19).
import { TRIAL_DAYS } from "./plans";

export const OFFER = {
  /** Free days of Pro from the moment sign-up finished. */
  freeDays: TRIAL_DAYS,
  /** Pro's one price, in so'm (UZS), for `periodMonths` months (Bekzod, 22 Dec 2026, TASKS.md Q18). */
  priceUzs: 299_000,
  periodMonths: 3,
} as const;

/** The parent's gentle reminder shows when the family had Pro (free days, paid time or both) and all of it is over.
 *  Never on child screens. */
export function needsPayReminder(freeEndsAt: string | undefined, paidUntil: string | undefined, now = Date.now()): boolean {
  const ends = [freeEndsAt, paidUntil].flatMap((d) => (d ? [Date.parse(d)] : []));
  return ends.length > 0 && ends.every((end) => end <= now);
}

/** "299 000" (a narrow space between thousands, as the rest of the app writes sums). */
export const fmtUzs = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
