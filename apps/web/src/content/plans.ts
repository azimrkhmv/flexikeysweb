// Free and Pro (spec §14): the same values as the server's settings (apps/api app/settings.py free_*). Pro has no
// limits. Pro's price is in content/offer.ts (OFFER, so'm only).

/** What Free includes. */
export const FREE = { planDays: 7, offlineVideos: false, therapistSharing: false } as const;
/** Pro is free for this many days from the end of sign-up (B216; the server's copy: TRIAL in billing/service.py). */
export const TRIAL_DAYS = 14;
/** The parent is reminded this many days before the trial ends (spec §14 PROPOSAL). */
export const TRIAL_REMIND_DAYS = 2;
/** The rows of the Free / Pro table, in the spec's order: [key, Free, Pro] ("yes", "no" or a message key). */
export const PLAN_ROWS: [string, string, string][] = [
  ["intake", "yes", "yes"],
  ["plan", "plans.free.plan", "plans.pro.plan"],
  ["games", "plans.free.games", "plans.pro.games"],
  ["offline", "no", "yes"],
  ["findHelp", "yes", "yes"],
  ["assistant", "plans.free.assistant", "plans.pro.assistant"],
  ["therapist", "no", "yes"],
  ["summary", "yes", "yes"],
];
