"use client";

// Shape of the mock database, shared constants and id/time helpers.

import type { Profession, TherapistAnswers, TherapistProfile } from "@/content/therapist";
import type { AccessSettings } from "../playcheck";
import type { Area, AreaProgress, LevelAim, Snapshot } from "../skill";
import type { TryRecord } from "../tries";
import type { AacCustomCard, AacEvent, AdaptationChange, AiMessage, Assignment, AuditLog, CareLink, Child, Consent, DailyAnswer, ExerciseVideo, FamilyMember, FeatureFlag, GameDone, IntakeAnswer, IntakeRound, Goal, InteractionEvent, LearningSession, LevelProgress, Note, Notification, PausedDay, Place, Plan, ReportReason, Slot, Booking, KitOrder, ProfileRecord, Roadmap, SkillMastery, TaskDone, User, Wallet } from "../types";

export interface ChildAuth {
  childId: string;
  grantedBy: "parent";
  exp: number;
}

export interface DB {
  v: number;
  /** Live mode: server data still loading (pages show a spinner instead of "signed out"). */
  loading?: boolean;
  /** Live mode (B127): the parts of a child's data that did not load, per child — only that block shows an error. */
  failed?: Record<string, string[]>;
  /** Live mode (B169): the parts not loaded yet, per child (and "family", lib/live/parts.ts). Never read as "none". */
  pending?: Record<string, string[]>;
  /** Live mode, admin: platform numbers computed by the server (the arrays hold no other families). */
  adminStats?: { users: number; children: number; paying: number; sessions: number; aiByRole: Record<string, number>; aiByDay: Record<string, number>; health: Record<string, boolean> };
  auth: { userId: string | null; child: ChildAuth | null };
  users: User[];
  familyMembers: FamilyMember[];
  children: Child[];
  consents: Consent[];
  profiles: ProfileRecord[];
  changes: AdaptationChange[];
  sessions: LearningSession[];
  events: InteractionEvent[];
  mastery: SkillMastery[];
  progress: LevelProgress[];
  wallets: Wallet[];
  assignments: Assignment[];
  careLinks: CareLink[];
  notes: Note[];
  goals: Goal[];
  aacEvents: AacEvent[];
  aacCards: AacCustomCard[];
  notifications: Notification[];
  audit: AuditLog[];
  flags: FeatureFlag[];
  /** Centre links (B113): a partner centre's sign-up link https://flexikeys.org/?ref=<code>. */
  centerLinks?: { id: string; name: string; code: string; at: string }[];
  /** Payments the team took by hand (B114; live: GET /admin/billing). `paidUntil` is a day, YYYY-MM-DD. */
  manualPayments?: { id: string; familyId: string; amountUzs: number; method: string; paidUntil: string; note: string; at: string }[];
  /** The pilot's "Send feedback" box; admins read it (live: GET /admin/feedback). */
  feedback?: { id: string; userId: string | null; email?: string | null; phone?: string | null; name?: string | null; page: string; text: string; at: string }[];
  aiMessages: AiMessage[];
  /** MOCK ONLY: the last sign-in code per email (B124; the server never returns it). */
  otp: { to: string; code: string; sentAt: number; tries: number }[];
  intakeAnswers: IntakeAnswer[];
  intakeRounds: IntakeRound[];
  videos: ExerciseVideo[];
  roadmaps: Roadmap[];
  tasksDone: TaskDone[];
  /** B128: games of a plan day played from the day page (optional: older browsers' demo data has none). */
  gamesDone?: GameDone[];
  pausedDays: PausedDay[];
  dailyAnswers: DailyAnswer[];
  /** Spec §7 try records (B14). */
  tries: TryRecord[];
  /** The play check's five access settings per child (B15). */
  accessProfiles: (AccessSettings & { childId: string; helpedByAdult: boolean; at: string })[];
  /** θ per skill area, moved by every clean try (B17). Areas without a row start from the intake (sel.skills).
   *  `aim`: the level an adult picked for its games (B239), kept apart from what the answers say. */
  skills: ({ childId: string; area: Area; theta: number; n: number } & LevelAim)[];
  /** The highest open tier per child and area (games spec §3.2, B83); no row = Seed (1). Never goes down. */
  areaTiers?: { childId: string; area: Area; topTier: number; openedAt: string }[];
  /** Each skill area's θ once a week (games spec §8.2, B89), written after each batch of tries that moved it. */
  skillSnapshots?: ({ childId: string; area: Area } & Snapshot)[];
  /** Live mode: the server's progress answer per child (GET /children/{id}/progress, or the therapist's). */
  skillProgress?: Record<string, AreaProgress[]>;
  /** Seconds of game time per child and day (YYYY-MM-DD), for the 20-minute daily limit (B18). */
  playTime: { childId: string; date: string; seconds: number }[];
  /** T1 of the therapist form, once per therapist (B23); the name is the user's. */
  therapistProfiles: TherapistProfile[];
  /** T2–T11 per child and therapist (B23). */
  therapistAnswers: { childId: string; therapistId: string; answers: TherapistAnswers; at: string }[];
  /** Live mode: the server's "not asked" questions per child (a therapist has no raw answers); the demo works them out. */
  notAsked?: Record<string, string[]>;
  /** A therapist's replies to the parent's movement clips (T9, B25). `clipId` is the P40 media id. */
  clipReplies: { id: string; childId: string; clipId: string; therapistId: string; text: string; at: string; name?: string }[];
  /** Live mode: the clips on the server (P40 movement clips), with a short-lived link to watch each. */
  clips?: { id: string; childId: string; url: string; exerciseId?: string }[];
  /** Feedback clips (spec §8, B29): the child doing one exercise, filmed from Today. Live: in `clips`. */
  feedbackClips: { id: string; childId: string; exerciseId: string; at: string }[];
  /** Live mode, parent: what the server says the therapists changed (GET /children/{id}/answers-in-use). */
  /** The owner's invites to a second adult (A8.4); accepted ones become a helper family member. */
  helperInvites: { id: string; familyId: string; email?: string; phone?: string; at: string; ownerName?: string }[];
  /** Free or Pro per family (A7.1, B21): the trial's start and the end of what was paid. No row = Free. */
  familyPlans: { familyId: string; trialStartedAt?: string; paidUntil?: string }[];
  /** Find help (B34): the checked places, and parents' reports of wrong information (one per person and place). */
  places: Place[];
  placeReports: { placeId: string; userId: string; reason: ReportReason; note?: string; at: string }[];
  /** Booking (B35): clinics' free times and families' bookings; one open booking per time. */
  slots: Slot[];
  bookings: Booking[];
  /** Home Kit orders (B38) per family. */
  kitOrders: KitOrder[];
  /** Live only: the therapist's summary of the family's assistant chats, per child (B31, B33). */
  /** Live only: every adult's chat about each child, for "Everything we store" (B41); never the words. */
  chatList?: Record<string, { userId: string; name: string; messages: number; at: string }[]>;
  /** Live, therapist: why each item of a shared child's plan is there (GET /therapist/children/{id}/plan-reasons). */
  planReasons?: Record<string, { exercisesAllowed: boolean; quick?: boolean; byAi: boolean; reasons: Roadmap["reasons"] }>;
  chatSummaries?: Record<string, { questions: number; topics: { topic: string; count: number }[]; warnings: { kind: "emergency" | "restricted"; at: string }[] }>;
  answersInUse?: Record<string, { updated: Record<string, { value: string | string[]; name: string; profession?: Profession; at: string }>; messages: { text: string; name: string; profession?: Profession; at: string }[] }>;
}

export class ApiError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export const CONSENT_VERSION = "2026-09-v1";
/** The Privacy policy a parent agrees to at sign-up (B112): its date. Same as the server's consent.VERSION. */
export const PRIVACY_VERSION = "2026-11-22";
/** Same limit as the server (MAX_CHILDREN_PER_FAMILY). */
export const MAX_CHILDREN = 3;
/** Demo sign-in emails (B124; mock: the code is shown on screen), and the numbers the demo people have on file. */
export const DEMO_EMAILS = { parent: "parent@demo.flexikeys.org", therapist: "therapist@demo.flexikeys.org", physio: "physio@demo.flexikeys.org", admin: "admin@demo.flexikeys.org", clinic: "clinic@demo.flexikeys.org" } as const;
export const DEMO_PHONES = { parent: "+998900000001", therapist: "+998900000002", physio: "+998900000003", admin: "+998900000004", clinic: "+998900000007" } as const;
export const PRICES: Record<Exclude<Plan, "free">, number> = { monthly: 49_000_00, yearly: 390_000_00 }; // tiyin
export const AI_DAILY_QUOTA = 30;
export const OTP_RESEND_MS = 60_000;
export const OTP_MAX_TRIES = 5;
export const CHILD_TOKEN_MS = 8 * 3600_000;
export const DAY = 86_400_000;

export const id = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
export const iso = (t = Date.now()) => new Date(t).toISOString();
/** The date on this device, YYYY-MM-DD: today, or the day of `t` (the server uses the Tashkent date). */
export const localDate = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA");
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L (SEC-5)
export const makeCode = (n = 6) => Array.from({ length: n }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join("");

/** Bump when the DB shape changes: browsers holding an older shape are reseeded instead of crashing. */
export const DB_VERSION = 22; // 22: B124, sign-in by email
/** Same limit as the server (MAX_HELPERS_PER_FAMILY). */
export const MAX_HELPERS = 1;
