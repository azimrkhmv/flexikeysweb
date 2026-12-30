"use client";

// Pure read functions over the DB. `sel.access` is the single authorization rule (PRD §15.4).

import { FREE_LEVELS, LEVEL_BY_ID, LEVELS, levelComplete } from "@/content/levels";
import { computeMetrics, startingProfile, withFloors } from "../adaptive";
import { levelAfter } from "../roadmap";
import { AREA_OF, AREAS, BEFORE_WEEKS, bestLevel, history, playedLevel, setterOf, SHOWN_AREAS, shownLevel, snapshotAt, SPEED_TRIES, speedOpen, START_FROM, startingTheta, weekStart, type Area, type AreaProgress, type LevelAim } from "../skill";
import type { Answers } from "@/content/intake";
import { isHealthQuestion, quickMissing, typicalFilled, upgrade } from "@/content/questionnaire";
import { rulesView } from "@/content/questionnaireBridge";
import { onlyEmptyClips } from "@/content/exercises";
import { FREE, TRIAL_DAYS, TRIAL_REMIND_DAYS } from "@/content/plans";
import { PRICE_FRESH_DAYS } from "@/content/places";
import { replaces, therapistInput, type Profession } from "@/content/therapist";
import { LANGS, type Lang } from "../i18n";
import { DAY, iso, localDate, type DB } from "./schema";
import type { AdaptiveProfile, Child, ConsentScope, GameKind, InputProfile, LevelProgress, Place, PlaceNeed, Roadmap, User, VideoStatus, Wallet } from "../types";

/** B236: the plan without exercises that have only an empty clip. The same plan object gives the same answer. */
const shown = new WeakMap<Roadmap, { videos: DB["videos"]; plan: Roadmap }>();
function withVideos(plan: Roadmap, videos: DB["videos"]): Roadmap {
  const known = shown.get(plan);
  if (known?.videos === videos) return known.plan;
  const empty = new Set(videos.filter(onlyEmptyClips).map((v) => v.id));
  const out = empty.size ? { ...plan, days: plan.days.map((d) => ({ ...d, exercises: d.exercises.filter((e) => !empty.has(e.videoId)) })) } : plan;
  shown.set(plan, { videos, plan: out });
  return out;
}

// ---------------------------------------------------------------- selectors (pure)
/** Distance on the Earth's surface in km (haversine), like the server's. */
function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export const sel = {
  /** The round the plans are built from: the last finished one; without one, the open round of a quick plan (B103) or
   *  the round opened again for its health answers (B186). */
  planRound(db: DB, childId: string) {
    const done = db.intakeRounds.filter((r) => r.childId === childId && r.completedAt).sort((a, b) => b.round - a.round)[0];
    if (done) return done;
    const plan = sel.roadmap(db, childId);
    return plan ? db.intakeRounds.find((r) => r.childId === childId && r.round === plan.round) : undefined;
  },
  // ---- intake, roadmap, video library (product spec 2026-10-06)
  /** Latest intake round of a child. */
  intakeRound: (db: DB, childId: string) => db.intakeRounds.filter((r) => r.childId === childId).sort((a, b) => b.round - a.round)[0] ?? null,
  intakeAnswers: (db: DB, childId: string, round: number): Answers =>
    Object.fromEntries(db.intakeAnswers.filter((a) => a.childId === childId && a.round === round).map((a) => [a.questionId, a.value])),
  roadmap: (db: DB, childId: string): Roadmap | null => {
    const plan = db.roadmaps.filter((r) => r.childId === childId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    return plan ? withVideos(plan, db.videos) : null;
  },
  video: (db: DB, videoId: string) => db.videos.find((v) => v.id === videoId) ?? null,
  videos: (db: DB) => db.videos,
  /** Exercises of the child's current plan marked done, oldest first. */
  /** B128: the current plan's game ticks. */
  gamesDone: (db: DB, childId: string) => {
    const plan = sel.roadmap(db, childId);
    return plan ? (db.gamesDone ?? []).filter((g) => g.roadmapId === plan.id) : [];
  },
  tasksDone: (db: DB, childId: string) => {
    const plan = sel.roadmap(db, childId);
    return plan ? (db.tasksDone ?? []).filter((t) => t.roadmapId === plan.id).sort((a, b) => a.at.localeCompare(b.at)) : [];
  },
  /** Paused dates of the child's current plan. */
  pausedDays: (db: DB, childId: string) => {
    const plan = sel.roadmap(db, childId);
    return plan ? (db.pausedDays ?? []).filter((p) => p.roadmapId === plan.id).map((p) => p.date) : [];
  },
  /** The date of each plan day: each paused day moves the rest of the plan one day later (the server's day_dates). */
  planDates: (db: DB, childId: string): string[] => {
    const plan = sel.roadmap(db, childId);
    if (!plan) return [];
    const paused = new Set(sel.pausedDays(db, childId));
    const dates: string[] = [];
    for (let t = Date.parse(plan.startDate); dates.length < plan.days.length; t += DAY) {
      const d = new Date(t).toISOString().slice(0, 10);
      if (!paused.has(d)) dates.push(d);
    }
    return dates;
  },
  /**
   * Which plan day falls on this date (YYYY-MM-DD): each paused day before it moves the plan forward one day, so a
   * paused day is never missed (spec §10). "paused" on a paused date, null before the plan starts or after it ends.
   */
  planDayOn: (db: DB, childId: string, date: string): number | "paused" | null => {
    const plan = sel.roadmap(db, childId);
    if (!plan) return null;
    const paused = sel.pausedDays(db, childId);
    if (paused.includes(date)) return "paused";
    const i = Math.round((Date.parse(date) - Date.parse(plan.startDate)) / DAY) - paused.filter((p) => p < date).length;
    return i >= 0 && i < plan.days.length ? i : null;
  },
  /** θ of every skill area: what clean tries made of it, or the first guess from the latest finished intake; and the
   *  level an adult picked for its games, if any (B239, `aimOf`). */
  skills: (db: DB, childId: string): Record<Area, { theta: number; n: number } & LevelAim> => {
    const round = sel.planRound(db, childId);
    const answers = round ? rulesView(round.questionnaire, sel.intakeAnswers(db, childId, round.round), localDate()) : {};
    const out = {} as Record<Area, { theta: number; n: number } & LevelAim>;
    // Areas with a question first: reasoning and speed start at the current θ of flexibility and attention.
    for (const area of [...AREAS].sort((a, b) => Number(a in START_FROM) - Number(b in START_FROM))) {
      const row = (db.skills ?? []).find((s) => s.childId === childId && s.area === area);
      const from = START_FROM[area];
      out[area] = row ? { theta: row.theta, n: row.n, aim: row.aim, aimFrom: row.aimFrom, aimBy: row.aimBy } : { theta: from ? out[from].theta : startingTheta(area, answers), n: 0 };
    }
    return Object.fromEntries(AREAS.map((a) => [a, out[a]])) as typeof out;
  },
  /** The highest open tier of every area (games spec §3.2): Seed (1) without a row. Live: from the progress answer. */
  tiers: (db: DB, childId: string): Record<Area, number> => {
    const live = db.skillProgress?.[childId];
    const top = (a: Area) => (live ? live.find((p) => p.area === a)?.topTier : (db.areaTiers ?? []).find((r) => r.childId === childId && r.area === a)?.topTier);
    return Object.fromEntries(AREAS.map((a) => [a, top(a) ?? 1])) as Record<Area, number>;
  },
  /**
   * The progress panel (games spec §8, B89): one card per shown area — access never, speed only while open. Live: the
   * server's answer; the demo works out the same from its snapshots. `therapist` adds the tries and access events of
   * the last 4 weeks.
   */
  skillProgress: (db: DB, childId: string, therapist = false): AreaProgress[] => {
    const live = db.skillProgress?.[childId];
    if (live) return live;
    const skills = sel.skills(db, childId);
    const tiers = sel.tiers(db, childId);
    const pro = sel.isPro(db, childId);
    const open = sel.speedOpen(db, childId);
    const thisWeek = weekStart(iso());
    const since = new Date(Date.now() - BEFORE_WEEKS * 7 * DAY).toISOString();
    return SHOWN_AREAS.filter((a) => a !== "speed" || open).map((area) => {
      const snaps = (db.skillSnapshots ?? []).filter((s) => s.childId === childId && s.area === area);
      const { theta, n, aim } = skills[area];
      const level = shownLevel(theta, n);
      const h = history(snaps, thisWeek);
      const mine = therapist ? (db.tries ?? []).filter((t) => t.childId === childId && t.ts >= since && AREA_OF[t.game as GameKind] === area) : [];
      return {
        area, level, best: bestLevel(snaps, level), weeks: h.weeks, now: snapshotAt(snaps, thisWeek)?.top ?? null, before: h.before, topTier: tiers[area],
        gameLevel: playedLevel(theta, tiers[area], pro, aim), foundLevel: playedLevel(theta, tiers[area], pro), setBy: setterOf(skills[area]),
        ...(therapist ? { tries: mine.length, accessEvents: mine.filter((t) => t.accessEvent).length } : {}),
      };
    });
  },
  /**
   * Speed is open (games spec §7.1): touch, no repeat guard, may let go, and access events under 10% of the latest 30
   * tries. Closed, its games and its level are hidden; its θ is kept. Live: the progress answer lists speed only then.
   */
  speedOpen: (db: DB, childId: string): boolean => {
    const live = db.skillProgress?.[childId];
    if (live) return live.some((p) => p.area === "speed");
    const access = (db.accessProfiles ?? []).find((a) => a.childId === childId);
    const recent = (db.tries ?? []).filter((t) => t.childId === childId).sort((a, b) => (a.ts < b.ts ? 1 : -1)).slice(0, SPEED_TRIES);
    return speedOpen(access, recent.map((t) => t.accessEvent));
  },
  /** What the play check found, or null before the first check (B127: "Finish the touch check"). */
  accessSettings: (db: DB, childId: string) => (db.accessProfiles ?? []).find((a) => a.childId === childId) ?? null,
  /** Seconds of game time today (this device's date). */
  playedToday: (db: DB, childId: string) => (db.playTime ?? []).find((p) => p.childId === childId && p.date === localDate())?.seconds ?? 0,
  /** The child's answer to the question of this day, if given. */
  dailyAnswer: (db: DB, childId: string, date: string) => (db.dailyAnswers ?? []).find((a) => a.childId === childId && a.date === date) ?? null,
  /** An exercise's level now: the plan's level, moved by the parent's easy / hard ratings (spec §8). */
  exerciseLevel: (db: DB, childId: string, videoId: string) => {
    const start = sel.roadmap(db, childId)?.days.flatMap((d) => d.exercises).find((e) => e.videoId === videoId)?.level ?? 1;
    return levelAfter(start, sel.tasksDone(db, childId).filter((t) => t.videoId === videoId).map((t) => t.feeling));
  },
  /** Language versions with this review status, and how many there are of each status. */
  videosByStatus: (db: DB, status: VideoStatus) => db.videos.flatMap((video) => LANGS.filter((l) => video.versions[l]?.status === status).map((lang) => ({ video, lang }))),
  /** The single rule for "a family may see this video": a physio approved this language version (spec §8). */
  usableVideos: (db: DB, lang: Lang) => db.videos.filter((v) => v.versions[lang]?.status === "approved"),

  me: (db: DB) => db.users.find((u) => u.id === db.auth.userId) ?? null,
  /** A parent who signed in by phone but has not given the basic consent and district yet. Staff skip it (A1.9). */
  needsSignup: (u: Pick<User, "role" | "email" | "phone" | "consentVersion" | "telegramLinked">) => u.role === "parent" && !!(u.email || u.phone || u.telegramLinked) && !u.consentVersion, // B168: a Telegram-only parent too
  /** An invite made for this person: their email (B124), or the phone of an older account. Never matches on empty. */
  isInvited: (i: { email?: string; phone?: string }, u?: Pick<User, "email" | "phone">) =>
    !!u && ((!!u.email && i.email === u.email) || (!!u.phone && i.phone === u.phone)),
  /** Live mode: server data not loaded yet — show a spinner, don't conclude "signed out". */
  loading: (db: DB) => !!db.loading,
  /** Live mode (B127): this part of the child's data did not load ("plan", "progress", "consents", …). */
  failed: (db: DB, childId: string, part: string) => !!db.failed?.[childId]?.includes(part),
  /** Live mode (B169): this part is not here yet, so its absence means nothing. The demo has everything at once. */
  pending: (db: DB, childId: string, part: string) => !!db.pending?.[childId]?.includes(part),
  /** What a block that needs these parts shows: itself ("here"), a skeleton, or "Try again". */
  parts: (db: DB, childId: string, parts: readonly string[]): "here" | "pending" | "failed" =>
    parts.some((p) => sel.failed(db, childId, p)) ? "failed" : parts.some((p) => sel.pending(db, childId, p)) ? "pending" : "here",
  /** Whether the family is Free or Pro is not known (yet): no lock and no offer is shown from a guess (B169). */
  familyPlanUnknown: (db: DB) => sel.parts(db, "family", ["family-plan"]) !== "here",
  childAuth: (db: DB) => (db.auth.child && db.auth.child.exp > Date.now() ? db.auth.child : null),
  child: (db: DB, childId: string) => db.children.find((c) => c.id === childId) ?? null,
  /** The family this person owns (a person owns at most one), or null. */
  ownFamily: (db: DB, userId: string) => db.familyMembers.find((m) => m.userId === userId && m.role === "owner")?.familyId ?? null,
  familyOwner: (db: DB, familyId: string | null) => db.familyMembers.find((m) => m.familyId === familyId && m.role === "owner")?.userId ?? null,
  /** The children of every family this person belongs to (owner or helper). */
  childrenOf: (db: DB, userId: string) => {
    const families = new Set(db.familyMembers.filter((m) => m.userId === userId).map((m) => m.familyId));
    return db.children.filter((c) => c.familyId !== null && families.has(c.familyId));
  },
  consents: (db: DB, childId: string) => db.consents.filter((c) => c.childId === childId && !c.withdrawnAt),
  hasConsent: (db: DB, childId: string, scope: ConsentScope) => db.consents.some((c) => c.childId === childId && c.scope === scope && !c.withdrawnAt),

  /** PRD §15.4 — the single authorization rule. Returns the relation or null (→ 404). */
  access(db: DB, userId: string | null, childId: string): "owner" | "helper" | "admin" | "therapist" | null {
    const u = db.users.find((x) => x.id === userId);
    const c = db.children.find((x) => x.id === childId);
    if (!u || !c || u.status === "disabled") return null;
    if (u.role === "admin") return "admin";
    if (u.role === "parent" && sel.ownFamily(db, u.id) === c.familyId) return "owner";
    if (u.role === "parent" && db.familyMembers.some((m) => m.userId === u.id && m.familyId === c.familyId && m.role === "helper")) return "helper";
    if (u.role === "therapist" && db.careLinks.some((l) => l.childId === childId && l.professionalId === u.id && l.status === "active" && l.kind === "therapist")) return "therapist";
    return null;
  },

  /** The adapted profile, never below the adult-set floors; a child with no sessions yet starts from their levels. */
  profile(db: DB, childId: string, input: InputProfile = "touch"): AdaptiveProfile {
    const support = db.children.find((c) => c.id === childId)?.support;
    const p = (db.profiles.find((p) => p.childId === childId && p.input === input) ?? db.profiles.find((p) => p.childId === childId))?.params;
    return p ? withFloors(p, support?.floors) : startingProfile(support);
  },
  changes: (db: DB, childId: string) => db.changes.filter((c) => c.childId === childId).sort((a, b) => b.at.localeCompare(a.at)),
  sessions: (db: DB, childId: string) => db.sessions.filter((s) => s.childId === childId).sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  /** Newest sessions with their adaptive-engine metrics (only sessions with events; live mode has none client-side). */
  sessionMetrics: (db: DB, childId: string, limit: number) =>
    sel
      .sessions(db, childId)
      .map((s) => ({ s, m: computeMetrics(db.events.filter((e) => e.sessionId === s.id)) }))
      .filter((r) => r.m.taps > 0)
      .slice(0, limit),
  mastery: (db: DB, childId: string) => LEVELS.map((l) => db.mastery.find((m) => m.childId === childId && m.skill === l.id) ?? { childId, skill: l.id, pKnown: 0, attempts: 0, updatedAt: "" }),
  wallet: (db: DB, childId: string): Wallet => db.wallets.find((w) => w.childId === childId) ?? { childId, coins: 0, stars: 0, owned: [] },
  levelProgress: (db: DB, childId: string, levelId: string): LevelProgress =>
    db.progress.find((p) => p.childId === childId && p.levelId === levelId) ?? { childId, levelId, completed: [], stars: 0 },

  /** The old level map's paid levels open with the family's Pro (B55). Never affects rewards. */
  entitled: (db: DB, childId: string) => sel.isPro(db, childId),
  /** done | open | sleeping (mastery gate) | plan (needs subscription — shown to the child as sleeping too). */
  levelState(db: DB, childId: string, index: number): "done" | "open" | "sleeping" | "plan" {
    const level = LEVELS[index];
    const p = sel.levelProgress(db, childId, level.id);
    if (levelComplete(level, p.completed)) return "done";
    if (index >= FREE_LEVELS && !sel.entitled(db, childId)) return "plan";
    if (index === 0) return "open";
    const prev = LEVELS[index - 1];
    return levelComplete(prev, sel.levelProgress(db, childId, prev.id).completed) ? "open" : "sleeping";
  },
  /**
   * Why a level can't be opened yet — null when it is playable. Therapist recommendations never change
   * this: levels open only through mastery, and paid levels only with access (FR-CUR-4, product rule 5).
   */
  lockReason(db: DB, childId: string, levelId: string): null | { kind: "mastery"; after: string } | { kind: "plan" } {
    const level = LEVEL_BY_ID[levelId];
    if (!level) return null;
    const state = sel.levelState(db, childId, level.n - 1);
    if (state === "plan") return { kind: "plan" };
    if (state === "sleeping") return { kind: "mastery", after: LEVELS[level.n - 2].id };
    return null;
  },
  dailyMinutes(db: DB, childId: string, days = 14) {
    const out: { date: string; minutes: number }[] = [];
    for (let d = days - 1; d >= 0; d--) {
      const date = iso(Date.now() - d * DAY).slice(0, 10);
      const minutes = db.sessions.filter((s) => s.childId === childId && s.startedAt.slice(0, 10) === date).reduce((a, s) => a + (s.minutes ?? 0), 0);
      out.push({ date, minutes });
    }
    return out;
  },
  /** Activities finished in the last 7 days. */
  weekActivities: (db: DB, childId: string) =>
    db.sessions.filter((s) => s.childId === childId && s.startedAt > iso(Date.now() - 7 * DAY)).reduce((a, s) => a + (s.activities ?? 0), 0),
  /** The level the child is working on now (first open, unfinished one) and how far along; null when all are done. */
  currentLevel(db: DB, childId: string) {
    const i = LEVELS.findIndex((_, k) => sel.levelState(db, childId, k) === "open");
    if (i < 0) return null;
    const level = LEVELS[i];
    const required = level.activities.filter((a) => !a.optional);
    const completed = sel.levelProgress(db, childId, level.id).completed;
    return { level, done: required.filter((a) => completed.includes(a.id)).length, total: required.length };
  },
  streak(db: DB, childId: string) {
    let n = 0;
    for (let d = 0; d < 60; d++) {
      const date = iso(Date.now() - d * DAY).slice(0, 10);
      const played = db.sessions.some((s) => s.childId === childId && s.startedAt.slice(0, 10) === date);
      if (played) n++;
      else if (d > 0) break;
    }
    return n;
  },
  assignmentsFor(db: DB, childId: string) {
    // A therapist's recommendations count only while their parent-approved link is active (FR-PAR-2).
    const linked = (userId: string) => db.careLinks.some((l) => l.childId === childId && l.professionalId === userId && l.status === "active");
    return db.assignments.filter((a) => a.childId === childId && linked(a.byUserId));
  },
  therapistChildren: (db: DB, userId: string) =>
    db.careLinks.filter((l) => l.professionalId === userId && l.status === "active").map((l) => sel.child(db, l.childId)).filter((c): c is Child => !!c),
  invitesFor: (db: DB, who?: Pick<User, "email" | "phone">) => db.careLinks.filter((l) => l.status === "invited" && sel.isInvited(l, who)),
  therapistProfile: (db: DB, userId: string) => (db.therapistProfiles ?? []).find((p) => p.userId === userId) ?? null,
  therapistAnswers: (db: DB, childId: string, therapistId: string) =>
    (db.therapistAnswers ?? []).find((r) => r.childId === childId && r.therapistId === therapistId)?.answers ?? {},
  /** Questions the plan reads as their typical answer: the parent said "No difficulty" in the Quick check (B76). */
  notAsked(db: DB, childId: string): string[] {
    if (db.notAsked?.[childId]) return db.notAsked[childId];
    const round = sel.intakeRound(db, childId);
    if (!round || !round.questionnaire || round.questionnaire === "p41") return [];
    return typicalFilled(sel.intakeAnswers(db, childId, round.round), localDate());
  },
  /** The parent's answers the therapists replaced, and by whom (newest wins), plus their messages (T11), newest first. */
  therapistUpdates(db: DB, childId: string) {
    const live = db.answersInUse?.[childId];
    if (live) return { ...live, mustNotText: [] as string[] };
    const health = sel.hasConsent(db, childId, "health");
    const rows = (db.therapistAnswers ?? []).filter((r) => r.childId === childId).sort((a, b) => a.at.localeCompare(b.at));
    const who = (r: (typeof rows)[number]) => ({
      name: db.users.find((u) => u.id === r.therapistId)?.name ?? "",
      profession: sel.therapistProfile(db, r.therapistId)?.profession,
      at: r.at,
    });
    const updated: Record<string, { value: string | string[]; name: string; profession?: Profession; at: string }> = {};
    for (const r of rows) for (const [q, value] of Object.entries(replaces(r.answers, health))) updated[q] = { value, ...who(r) };
    const messages = rows.filter((r) => r.answers.T11).map((r) => ({ text: r.answers.T11!, ...who(r) })).reverse();
    const mustNotText = rows.map((r) => r.answers.T6?.text.trim()).filter((x): x is string => !!x && health);
    return { updated, messages, mustNotText };
  },
  /** The plan input from what the therapists set (the engine's TherapistInput), or undefined. */
  therapistInput: (db: DB, childId: string) =>
    therapistInput(
      (db.therapistAnswers ?? []).filter((r) => r.childId === childId).sort((a, b) => a.at.localeCompare(b.at)).map((r) => r.answers),
      sel.hasConsent(db, childId, "health"),
    ),
  /** B186: the health answers were deleted with the consent, the consent is given again, and the questions wait in the
   *  open round. Until that round is finished the plan has games only, and not because a doctor is needed. */
  healthAgain(db: DB, childId: string): boolean {
    const plan = sel.roadmap(db, childId);
    const open = sel.intakeRound(db, childId);
    if (!plan || plan.exercisesAllowed || !open || open.completedAt || !sel.hasConsent(db, childId, "health")) return false;
    const used = sel.planRound(db, childId);
    if (!used) return false;
    if (!Object.keys(sel.intakeAnswers(db, childId, used.round)).some(isHealthQuestion)) return true;
    return !used.completedAt && (!plan.quick || !sel.holds(db, childId).length);
  },
  /** B260: the plan has games only because the parent skipped the questions: some are still open, so nobody knows yet
   *  which exercises are safe. False for games only on a doctor's word (those questions are all answered). */
  questionsSkipped(db: DB, childId: string): boolean {
    const plan = sel.roadmap(db, childId);
    const round = sel.intakeRound(db, childId);
    if (!plan?.quick || plan.exercisesAllowed || !round || round.completedAt || (round.questionnaire ?? "p41") === "p41") return false;
    if (sel.parts(db, childId, ["answers", "consents"]) !== "here") return false;
    return !sel.hasConsent(db, childId, "health") || quickMissing(upgrade(sel.intakeAnswers(db, childId, round.round)), localDate(), true).length > 0;
  },
  /** Why the last finished round gives games only (IQ3, A4.8): "autism_only", or answers that need a doctor first. */
  holds: (db: DB, childId: string): string[] => {
    const round = sel.planRound(db, childId);
    const hold = round ? rulesView(round.questionnaire, sel.intakeAnswers(db, childId, round.round), localDate())._hold : undefined;
    return Array.isArray(hold) ? (hold as string[]) : [];
  },
  /** The answers the plan is built from: the parent's, with the therapists' answers put in. */
  answersInUse: (db: DB, childId: string, answers: Answers): Answers => {
    const merged: Answers = { ...answers };
    for (const [q, u] of Object.entries(sel.therapistUpdates(db, childId).updated)) merged[q] = u.value;
    return merged;
  },
  /** The parent's movement clips (P40 media ids, latest round) when the movement-videos consent is given. */
  movementClips(db: DB, childId: string): string[] {
    if (db.clips) return db.clips.filter((c) => c.childId === childId && !c.exerciseId).map((c) => c.id);
    const round = sel.intakeRound(db, childId);
    const ids = round ? sel.intakeAnswers(db, childId, round.round).P40 : undefined;
    return sel.hasConsent(db, childId, "movement_videos") && Array.isArray(ids) ? ids : [];
  },
  /** Feedback clips of one child (B29), oldest first, with the exercise each one shows; only with the consent. */
  feedbackClips(db: DB, childId: string): { id: string; exerciseId: string }[] {
    if (!sel.hasConsent(db, childId, "movement_videos")) return [];
    if (db.clips) return db.clips.filter((c) => c.childId === childId && c.exerciseId).map((c) => ({ id: c.id, exerciseId: c.exerciseId! }));
    return (db.feedbackClips ?? []).filter((c) => c.childId === childId).map((c) => ({ id: c.id, exerciseId: c.exerciseId }));
  },
  /** Live: the server's short-lived link to watch a clip (demo clips are on this device). */
  clipUrl: (db: DB, clipId: string) => db.clips?.find((c) => c.id === clipId)?.url,
  clipReplies: (db: DB, childId: string, clipId: string) =>
    (db.clipReplies ?? []).filter((r) => r.childId === childId && r.clipId === clipId).map((r) => ({ ...r, name: r.name ?? db.users.find((u) => u.id === r.therapistId)?.name ?? "" })),
  /** Free or Pro for this family now (the server's status_of, apps/api billing/router.py). */
  familyPlan(db: DB, familyId: string | null, now = Date.now()) {
    const row = (db.familyPlans ?? []).find((p) => p.familyId === familyId);
    const trialEndsAt = row?.trialStartedAt ? iso(Date.parse(row.trialStartedAt) + TRIAL_DAYS * DAY) : undefined;
    const paid = !!row?.paidUntil && Date.parse(row.paidUntil) > now;
    const trial = !!trialEndsAt && Date.parse(trialEndsAt) > now;
    return { plan: paid || trial ? ("pro" as const) : ("free" as const), trial: trial && !paid, trialUsed: !!trialEndsAt, trialEndsAt, paidUntil: row?.paidUntil };
  },
  /** When the family's trial ends, if that is within TRIAL_REMIND_DAYS (spec §14: a reminder 2 days before). */
  trialEndsSoon(db: DB, familyId: string | null, now = Date.now()): string | null {
    const p = sel.familyPlan(db, familyId, now);
    return p.trial && p.trialEndsAt && Date.parse(p.trialEndsAt) - now <= TRIAL_REMIND_DAYS * DAY ? p.trialEndsAt : null;
  },
  /** The family whose plan counts for this adult (the server's plan_family): their own if it has a child, else the one
   * they help, else their own. A helper owns a family too, since their first sign-in, usually an empty one. */
  familyOf(db: DB, userId: string): string | null {
    const own = sel.ownFamily(db, userId);
    if (own && db.children.some((c) => c.familyId === own)) return own;
    return db.familyMembers.find((m) => m.userId === userId && m.familyId !== own)?.familyId ?? own;
  },
  isPro: (db: DB, childId: string) => sel.familyPlanUnknown(db) || sel.familyPlan(db, sel.child(db, childId)?.familyId ?? null).plan === "pro",
  /** How many plan days the child's family has (null on Pro): Free has the first week (A7.2). */
  freeDays: (db: DB, childId: string): number | null => (sel.isPro(db, childId) ? null : FREE.planDays),
  /** Find help (B34, the server's /places): places for this need (every place without one), free state centres
   * first, then by distance from `pos`, or else the parent's district, then region, then name. */
  places(db: DB, need: PlaceNeed | null, me: User | null, pos?: { lat: number; lng: number }) {
    const km = (p: Place) => (pos && p.lat !== undefined && p.lng !== undefined ? distanceKm(pos, { lat: p.lat, lng: p.lng }) : undefined);
    return (db.places ?? [])
      .filter((p) => !need || p.needs.includes(need))
      .map((p) => ({ ...p, distanceKm: km(p) }))
      .sort(
        (a, b) =>
          Number(a.kind !== "state_centre") - Number(b.kind !== "state_centre") ||
          (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
          Number(a.district !== me?.district?.district) - Number(b.district !== me?.district?.district) ||
          Number(a.region !== me?.district?.region) - Number(b.region !== me?.district?.region) ||
          a.name.localeCompare(b.name),
      );
  },
  /** The clinic dashboard (B36): this clinic's own places only. */
  clinicPlaces: (db: DB, userId: string) => (db.places ?? []).filter((p) => p.clinicId === userId).sort((a, b) => a.name.localeCompare(b.name)),
  /** A place's times from now on, with the open booking of each (the server's /clinic/places/{id}/slots + bookings). */
  clinicSlots(db: DB, placeId: string, now = Date.now()) {
    return (db.slots ?? [])
      .filter((s) => s.placeId === placeId && Date.parse(s.startsAt) >= now)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map((s) => ({ ...s, booked: (db.bookings ?? []).some((b) => b.slotId === s.id && b.status !== "cancelled") }));
  },
  /** A place's bookings from now on, with what the clinic is told: the child's first name and age, the parent's phone. */
  clinicBookings(db: DB, placeId: string, now = Date.now()) {
    const slots = new Map((db.slots ?? []).filter((s) => s.placeId === placeId && Date.parse(s.startsAt) >= now).map((s) => [s.id, s]));
    return (db.bookings ?? [])
      .filter((b) => slots.has(b.slotId))
      .map((b) => {
        const c = sel.child(db, b.childId);
        return { ...b, slot: slots.get(b.slotId)!, childName: c?.name ?? "", birthYear: c?.birthYear, parentPhone: sel.user(db, b.bookedBy)?.phone };
      })
      .sort((a, b) => a.slot.startsAt.localeCompare(b.slot.startsAt));
  },
  place: (db: DB, placeId: string) => (db.places ?? []).find((p) => p.id === placeId),
  /** Checked longer than 6 months ago: "price not recently checked" (spec §11). */
  priceOld: (p: Place, now = Date.now()) => now - Date.parse(p.checkedAt) > PRICE_FRESH_DAYS * DAY,
  /** The free times still to come, earliest first; a taken time is never listed (the server's /places/{id}/slots). */
  freeSlots(db: DB, placeId: string, now = Date.now()) {
    const taken = new Set((db.bookings ?? []).filter((b) => b.status !== "cancelled").map((b) => b.slotId));
    return (db.slots ?? []).filter((s) => s.placeId === placeId && Date.parse(s.startsAt) > now && !taken.has(s.id)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  },
  /** A child's bookings with their time and place, by time. */
  bookingsOf: (db: DB, childId: string) =>
    (db.bookings ?? [])
      .filter((b) => b.childId === childId)
      .map((b) => {
        const slot = db.slots.find((s) => s.id === b.slotId)!;
        return { ...b, slot, place: db.places.find((p) => p.id === slot.placeId) };
      })
      .sort((a, b) => a.slot.startsAt.localeCompare(b.slot.startsAt)),
  /** The family's Home Kit orders, newest first (every member sees them). */
  kitOrders: (db: DB, familyId: string | null) => (db.kitOrders ?? []).filter((o) => o.familyId === familyId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  placeReported: (db: DB, placeId: string, userId: string) => (db.placeReports ?? []).some((r) => r.placeId === placeId && r.userId === userId),
  /** The helpers of a family and the invites still open (A8.4). */
  helpers: (db: DB, familyId: string | null) => ({
    helpers: db.familyMembers.filter((m) => m.familyId === familyId && m.role === "helper").map((m) => db.users.find((u) => u.id === m.userId)).filter((u): u is User => !!u),
    invites: (db.helperInvites ?? []).filter((i) => i.familyId === familyId),
  }),
  /** Invites to help in another family, for this person's number. */
  helperInvitesFor: (db: DB, who?: Pick<User, "email" | "phone">) =>
    (db.helperInvites ?? []).filter((i) => sel.isInvited(i, who)).map((i) => ({ ...i, ownerName: i.ownerName ?? db.users.find((u) => u.id === sel.familyOwner(db, i.familyId))?.name ?? "" })),
  careLinks: (db: DB, childId: string) => db.careLinks.filter((l) => l.childId === childId && l.status !== "revoked"),
  notifications: (db: DB, userId: string) => db.notifications.filter((n) => n.userId === userId).sort((a, b) => b.at.localeCompare(a.at)),
  aacStats(db: DB, childId: string) {
    const ev = db.aacEvents.filter((e) => e.childId === childId && e.at > iso(Date.now() - 7 * DAY));
    const counts = new Map<string, number>();
    ev.forEach((e) => e.cardIds.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1)));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const avgLen = ev.length ? ev.reduce((a, e) => a + e.cardIds.length, 0) / ev.length : 0;
    return { sentences: ev.length, avgLen: Math.round(avgLen * 10) / 10, top, recent: ev.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8) };
  },

  // ---- reads used by the dashboards (one place to swap for API calls; components never touch db.* directly)
  user: (db: DB, userId: string) => db.users.find((u) => u.id === userId) ?? null,
  flag: (db: DB, key: string, fallback = false) => db.flags.find((f) => f.key === key)?.enabled ?? fallback,
  profiles: (db: DB, childId: string) => db.profiles.filter((p) => p.childId === childId),
  aacCustomCards: (db: DB, childId: string) => db.aacCards.filter((c) => c.childId === childId),
  aiMessages: (db: DB, userId: string, childId: string | null) => db.aiMessages.filter((m) => m.userId === userId && m.childId === childId),
  /** The assistant chats about one child: one per adult who asked, newest first (B40). */
  chats(db: DB, childId: string): { userId: string; name: string; messages: number; at: string }[] {
    if (db.chatList?.[childId]) return db.chatList[childId]; // live: the server's list
    const by = new Map<string, { userId: string; name: string; messages: number; at: string }>();
    for (const m of db.aiMessages.filter((x) => x.childId === childId)) {
      const c = by.get(m.userId) ?? { userId: m.userId, name: sel.user(db, m.userId)?.name ?? "", messages: 0, at: m.at };
      by.set(m.userId, { ...c, messages: c.messages + 1, at: m.at > c.at ? m.at : c.at });
    }
    return [...by.values()].sort((a, b) => b.at.localeCompare(a.at));
  },
  /** B58: why each item of the child's current plan is there (live: the server's answer for a shared child). */
  planReasons(db: DB, childId: string): NonNullable<DB["planReasons"]>[string] | null {
    if (db.planReasons?.[childId]) return db.planReasons[childId];
    const plan = sel.roadmap(db, childId);
    return plan && { exercisesAllowed: plan.exercisesAllowed, quick: !!plan.quick, byAi: plan.reasons.some((r) => r.source), reasons: plan.reasons };
  },
  /** The therapist's summary of the family's assistant chats: topics and warnings, never the chat (spec §12, B31).
   *  The server's GET /therapist/children/{id}/assistant-summary. */
  chatSummary(db: DB, childId: string): NonNullable<DB["chatSummaries"]>[string] {
    if (db.chatSummaries?.[childId]) return db.chatSummaries[childId]; // live: the server's summary
    const asked = db.aiMessages.filter((m) => m.childId === childId && m.role === "user" && ["owner", "helper"].includes(sel.access(db, m.userId, childId) ?? ""));
    const counts = new Map<string, number>();
    asked.flatMap((m) => m.topics ?? ["other"]).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
    return {
      questions: asked.length,
      topics: [...counts].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count),
      warnings: asked.filter((m) => m.emergency).map((m) => ({ kind: "emergency" as const, at: m.at })).sort((a, b) => b.at.localeCompare(a.at)),
    };
  },
  /** How many of each kind of thing we store about one child, in the order a parent reads them (B40). */
  stored(db: DB, childId: string): [kind: string, n: number][] {
    const of = <T extends { childId?: string }>(xs: T[] | undefined) => (xs ?? []).filter((x) => x.childId === childId).length;
    return (
      [
        ["answers", of(db.intakeAnswers)],
        ["plans", of(db.roadmaps)],
        ["tasks", of(db.tasksDone)],
        ["daily", of(db.dailyAnswers)],
        ["tries", of(db.tries)],
        ["videos", sel.movementClips(db, childId).length + sel.feedbackClips(db, childId).length],
        ["chats", sel.chats(db, childId).length],
        ["voice", of(db.aacCards)],
        ["therapists", of(db.therapistAnswers) + of(db.clipReplies)],
        ["consents", of(db.consents)],
      ] as [string, number][]
    ).filter(([, n]) => n > 0);
  },
  /** Notes about a child: a therapist sees their own; a parent sees the ones shared with them. */
  notes: (db: DB, childId: string, by: { authorId: string } | { visibleToParent: true }) =>
    db.notes.filter((n) => n.childId === childId && ("authorId" in by ? n.authorId === by.authorId : n.visibleToParent)),
  goals: (db: DB, childId: string) => db.goals.filter((g) => g.childId === childId),
  openGoals: (db: DB, childId: string) => db.goals.filter((g) => g.childId === childId && !g.done).length,
  recommendations: (db: DB, childId: string) => db.assignments.filter((a) => a.kind === "therapist" && a.childId === childId),

  // ---- admin-only reads (/admin/*)
  admin: {
    users: (db: DB) => db.users,
    feedback: (db: DB) => db.feedback ?? [],
    /** Every family with its owner and its plan now (Free, Pro or the trial). */
    familyPlans: (db: DB) =>
      db.familyMembers.filter((m) => m.role === "owner").map((m) => ({ familyId: m.familyId, ownerId: m.userId, ...sel.familyPlan(db, m.familyId) })),
    /** B114: every family with its owner, plan and payments taken by hand, newest payment first (GET /admin/billing). */
    billing: (db: DB) =>
      sel.admin.familyPlans(db).map((f) => {
        const owner = sel.user(db, f.ownerId);
        return {
          familyId: f.familyId,
          ownerId: f.ownerId,
          ownerName: owner?.name || null,
          ownerEmail: owner?.email ?? null,
          ownerPhone: owner?.phone ?? null,
          signedUpAt: owner?.signedUpAt ?? null,
          plan: { plan: f.plan, trial: f.trial, trialEndsAt: f.trialEndsAt, paidUntil: f.paidUntil },
          payments: (db.manualPayments ?? [])
            .filter((p) => p.familyId === f.familyId)
            .map((p) => ({ id: p.id, amountUzs: p.amountUzs, method: p.method, paidUntil: p.paidUntil, note: p.note, createdAt: p.at }))
            .reverse(),
        };
      }),
    audit: (db: DB) => db.audit,
    flags: (db: DB) => db.flags,
    /** Every Home Kit order: the open ones first, newest first (the server's GET /admin/kit-orders). */
    kitOrders: (db: DB) =>
      [...(db.kitOrders ?? [])].sort((a, b) => Number(["delivered", "cancelled"].includes(a.status)) - Number(["delivered", "cancelled"].includes(b.status)) || b.createdAt.localeCompare(a.createdAt)),
    /** AI questions asked (user turns only), with the asker's role for the usage chart. */
    aiQuestions: (db: DB) => db.aiMessages.filter((m) => m.role === "user").map((m) => ({ ...m, askerRole: sel.user(db, m.userId)?.role ?? "parent" })),
    /** AI questions per day (the given ISO dates) and per asker role. */
    aiUsage(db: DB, days: string[]) {
      if (db.adminStats) return { byDay: days.map((d) => db.adminStats!.aiByDay[d] ?? 0), byRole: db.adminStats.aiByRole };
      const asked = sel.admin.aiQuestions(db);
      const byRole: Record<string, number> = {};
      for (const m of asked) byRole[m.askerRole] = (byRole[m.askerRole] ?? 0) + 1;
      return { byDay: days.map((d) => asked.filter((m) => m.at.startsWith(d)).length), byRole };
    },
    /** Live: which services answer (null = not checked; demo shows none). */
    health: (db: DB): Record<string, boolean> | null => (db.adminStats ? { api: true, ...db.adminStats.health } : null),
    stats(db: DB, since: string) {
      if (db.adminStats) return { users: db.adminStats.users, children: db.adminStats.children, paying: db.adminStats.paying, sessions: db.adminStats.sessions };
      return {
        users: db.users.length,
        children: db.children.length,
        paying: db.familyMembers.filter((m) => m.role === "owner" && sel.familyPlan(db, m.familyId).plan === "pro").length,
        sessions: db.sessions.filter((s) => s.startedAt > since).length,
      };
    },
  },
};
