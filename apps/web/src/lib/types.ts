import type { Lang } from "./i18n";
import type { Area, StepN, Tier } from "./skill";

export type L10n<T = string> = Record<Lang, T>;

// ---------- Accounts ----------
/** `physio` reviews exercise videos before families see them (spec §8); `clinic` publishes free times (spec §11). */
export type Role = "parent" | "therapist" | "physio" | "clinic" | "admin";
export type UserStatus = "active" | "pending_verification" | "disabled";

export interface User {
  id: string;
  name: string;
  role: Role;
  status: UserStatus;
  uiLang: Lang;
  /** Sign-in is email + a code sent there (B124), lowercase. */
  email?: string;
  /** A phone checked by SMS: the sign-in of older accounts (spec §4): +998XXXXXXXXX. */
  phone?: string;
  /** City/region and district ids from content/districts.ts (Find help, booking, Home Kit delivery). */
  district?: { region: string; district: string };
  /** Basic consent (account, play data) accepted at sign-up. */
  consentVersion?: string;
  /** When the sign-up step was finished (B113; the free days of Pro start here, B216). Live: from the server. */
  signedUpAt?: string;
  /** The centre link's code this parent came through (B113); the first known code, never overwritten. */
  ref?: string;
  /** Live: an admin signed in with the SMS code only; the authenticator code comes next (A13.1). */
  needsSecondStep?: boolean;
  /** Live: "Log in with Telegram" works for this account (B168), and its @username if Telegram gave one. */
  telegramLinked?: boolean;
  telegramUsername?: string;
  createdAt: string;
}

// ---------- Children ----------
/** How the child selects things (design: 4 input methods; physical keyboard always works). */
export type AccessMode = "touch" | "dwell" | "scan";
export type InputProfile = "touch" | "pointer" | "keyboard";

/** A child belongs to a family, not to one parent (spec §4): one owner, plus helpers who may see the children. */
export interface FamilyMember {
  familyId: string;
  userId: string;
  role: "owner" | "helper";
}

export interface Child {
  id: string;
  familyId: string;
  name: string;
  birthYear: number;
  learningLang: Lang;
  uiLang: Lang;
  avatar: string;
  access: AccessMode;
  /** Optional: how the child moves, sees and communicates, and the access settings adults chose. */
  support?: ChildSupport;
  equipped: { hat?: string; color?: string; bg?: string };
  /** Spec §5 P2/P3/P4 (children made by the intake). birthYear stays for the older screens. */
  birthDate?: string;
  sex?: "boy" | "girl";
  relationship?: "mother" | "father" | "grandparent" | "carer";
  createdAt: string;
}

export type CviColor = "yellow" | "red" | "green" | "blue";

/** Function level I–V of a classification system; undefined = the parent doesn't know. */
export type FnLevel = 1 | 2 | 3 | 4 | 5;
/** Params an adult can set a minimum for — the adaptive engine never goes below it. */
export type FloorKey = "dwellMs" | "debounceMs" | "keyScale" | "targetScale";

export interface ChildSupport {
  /** Hand use (MACS), communication (CFCS), vision (VFCS) — parent-reported, used only for starting settings. */
  macs?: FnLevel;
  cfcs?: FnLevel;
  vfcs?: FnLevel;
  /** No moving or glowing effects (seizures, photosensitivity, vision difficulties). */
  calm?: boolean;
  /**
   * Vision mode for cerebral/cortical visual impairment: calm screen + plain dark background, no mascot, every
   * target outlined in the child's preferred colour, slower "watch" sequences.
   */
  cvi?: { color: CviColor };
  floors?: Partial<Record<FloorKey, number>>;
  /** Switch scanning: ms per item, auto (1 switch) or step (2 switches: Space moves, Enter selects), speak items. */
  scan?: { stepMs: number; mode: "auto" | "step"; speak: boolean };
  /** Hover / eye-gaze "waiting" time in ms. */
  hoverMs?: number;
}

/** `health` gates the exercise roadmap; `movement_videos` gates P40 clips (spec §4). */
export type ConsentScope = "core" | "health" | "movement_videos" | "ai_processing" | "voice_recording" | "therapist_sharing";

export interface Consent {
  id: string;
  childId: string;
  scope: ConsentScope;
  version: string;
  grantedBy: string;
  grantedAt: string;
  withdrawnAt?: string;
}

// ---------- Adaptive ----------
export interface AdaptiveProfile {
  keyScale: number; // 1.0 – 1.6 multiplier on the 76px base key
  spacing: number; // px gap between keys/targets
  dwellMs: number; // press‑and‑hold before accept (0 = plain tap)
  debounceMs: number; // repeated presses inside this window are ignored
  hintLevel: number; // 0 none · 1 highlight · 2 pulse + arrow · 3 audio prompt
  optionCount: number; // how many choices in Prompt & Options activities (2–4)
  targetScale: number; // size multiplier for non‑keyboard targets
  traceTolerance: number; // px distance accepted from a tracing path
  breakAfterMin: number; // suggest a break after N minutes
}

export type ParamKey = keyof AdaptiveProfile;

export interface ProfileRecord {
  childId: string;
  input: InputProfile;
  params: AdaptiveProfile;
  version: number;
  /** Hysteresis: last direction per param, blocks the opposite direction for `left` sessions, then expires. */
  lastDir: Partial<Record<ParamKey, { dir: 1 | -1; left: number }>>;
  updatedAt: string;
}

export interface AdaptationChange {
  id: string;
  childId: string;
  input: InputProfile;
  param: ParamKey;
  from: number;
  to: number;
  /** i18n key under `adapt.*` — plain‑language explanation for adults. */
  reasonKey: string;
  at: string;
}

// ---------- Sessions & telemetry ----------
export interface LearningSession {
  id: string;
  childId: string;
  input: InputProfile;
  platform: "web";
  startedAt: string;
  endedAt?: string;
  minutes?: number;
  activities: number;
}

export type EventType = "select" | "key" | "accidental_tap" | "debounced" | "hint_shown" | "trace_point" | "item_completed";

export interface InteractionEvent {
  sessionId: string;
  t: number; // ms since session start
  type: EventType;
  levelId?: string;
  activityId?: string;
  target?: string;
  actual?: string;
  correct?: boolean;
  latencyMs?: number;
  /** Distance from target center divided by target size (touch/pen only). */
  offsetRatio?: number;
  pointerType?: "touch" | "pen" | "mouse" | "keyboard" | "switch";
  /** The step played (skill games, games spec §3.1): its difficulty counts for the try. */
  tier?: number;
  step?: number;
}

export interface SkillMastery {
  childId: string;
  skill: string; // level id
  pKnown: number; // 0..1
  attempts: number;
  updatedAt: string;
}

export interface LevelProgress {
  childId: string;
  levelId: string;
  completed: string[]; // activity ids
  stars: number;
}

export interface Wallet {
  childId: string;
  coins: number;
  stars: number;
  owned: string[];
}

// ---------- Care ----------
/** A therapist's recommendation of a level for one child. */
export interface Assignment {
  id: string;
  kind: "therapist";
  byUserId: string;
  childId: string;
  levelId: string;
  note: string;
  due?: string;
  createdAt: string;
}

export interface CareLink {
  id: string;
  childId: string;
  kind: "therapist";
  /** Invites by email (B124) or, older ones, by phone (spec P41). */
  email?: string;
  phone?: string;
  professionalId?: string;
  /** Live mode: the child's name on a therapist's invite, and the therapist's name on the parent's list. */
  childName?: string;
  therapistName?: string;
  status: "invited" | "active" | "revoked";
  code: string;
  createdAt: string;
  revokedAt?: string;
}

export interface Note {
  id: string;
  childId: string;
  authorId: string;
  text: string;
  visibleToParent: boolean;
  createdAt: string;
}

export interface Goal {
  id: string;
  childId: string;
  authorId: string;
  text: string;
  done: boolean;
  createdAt: string;
}

// ---------- AAC ----------
export interface AacCard {
  id: string;
  category: string;
  emoji: string;
  label: L10n;
  core?: boolean;
}

export interface AacCustomCard {
  id: string;
  childId: string;
  category: string;
  emoji: string;
  label: string;
  /** The parent's own photo / recorded voice (live: served by the API; demo: in this browser). */
  photo?: string;
  audio?: string;
  createdAt: string;
}

export interface AacEvent {
  id: string;
  childId: string;
  cardIds: string[];
  sentence: string;
  lang: Lang;
  at: string;
}

// ---------- Misc ----------
export interface Notification {
  id: string;
  userId: string;
  titleKey: string;
  vars?: Record<string, string | number>;
  read: boolean;
  at: string;
}

export type Plan = "free" | "monthly" | "yearly";

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  target: string;
  diff?: string;
  at: string;
}

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  description: string;
}

export interface AiMessage {
  id: string;
  userId: string;
  childId?: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  /** Emergency words: the answer is the fixed 103 message (spec §12). */
  emergency?: boolean;
  /** A question's topics, for the therapist's summary (B31). */
  topics?: string[];
}

// ---------- Content ----------
export interface VocabItem {
  id: string;
  emoji?: string;
  /** Hex swatch for colors. */
  color?: string;
  /** SVG shape name for shapes. */
  shape?: "circle" | "square" | "triangle" | "star" | "heart" | "rectangle";
  /** Drawn picture for things with no widely supported emoji (Emoji ≥13 shows as a blank box on older devices). */
  art?: "toothbrush";
  /** Big glyph for numbers/letters. */
  glyph?: string;
  word: L10n;
}

export interface SceneRound {
  scene: string; // emoji composition shown large
  prompt: L10n;
  options: string[]; // vocab ids
  answer: string;
}

/** Drawing sets imported from the Flutter app (src/content/drawing, scripts/import-flutter-drawing.py). */
export type TraceSet = "letters" | "numbers" | "objects";
export type ColoringSet = "fruits" | "animals" | "nature" | "transport";

/**
 * `optional`: rewarded, but not needed to finish the level (mastery gate) — the drawing activities, so a
 * child who can't draw is never held back and levels already finished stay finished.
 */
export type Activity = (
  | { id: string; kind: "find_same"; items: string[] }
  | { id: string; kind: "listen_pick"; items: string[] }
  | { id: string; kind: "count"; items: string[]; max: number }
  | { id: string; kind: "sort"; groups: { label: L10n; icon: string; items: string[] }[] }
  | { id: string; kind: "sequence"; items: string[]; length: number }
  | { id: string; kind: "missing"; items: string[] }
  | { id: string; kind: "light_path"; length: number }
  | { id: string; kind: "path"; shape: "wave" | "hill" | "zigzag" | "loop" }
  | { id: string; kind: "scene"; rounds: SceneRound[] }
  | { id: string; kind: "puzzle"; item: string; grid: 2 | 3 }
  | { id: string; kind: "type"; mode: "letter" | "word" | "listen"; words: L10n<string[]> }
  | { id: string; kind: "sentence"; sentences: L10n<string[]> }
  | { id: string; kind: "story"; pages: { scene: string; text: L10n }[]; question?: SceneRound }
  // Drawing (PRD §9.7) — trace / connect-the-dots use the Flutter stroke data; items: glyph labels or object ids.
  | { id: string; kind: "trace"; set: TraceSet; items: L10n<string[]> }
  | { id: string; kind: "dots"; items: string[] }
  | { id: string; kind: "color"; set: ColoringSet }
  | { id: string; kind: "maze"; size: 3 | 4 | 5; rounds: number }
  | { id: string; kind: "paint" }
) & { optional?: boolean };

export type ActivityKind = Activity["kind"];
/** Kinds that exist only as skill games (games spec 8 Nov 2026, §6); no theme-world activity uses them. */
export type SkillOnlyKind = "odd_one_out" | "track_fish" | "which_way" | "find_cloudy" | "grow_cloudy" | "card_pairs" | "shopping_list" | "n_back" | "pairs_recall"
  | "switch_sort" | "opposite" | "secret_rule" | "next_pattern" | "balance" | "pipes" | "logic_houses" | "shadow_match"
  | "more_less" | "number_line" | "bazaar" | "missing_number" | "rhyme" | "word_builder" | "do_what_i_say" | "quick_snap" | "tap_star" | "fast_sort";
/** Every kind of game: the theme worlds' kinds and the skill-only ones. */
export type GameKind = ActivityKind | SkillOnlyKind;

/** The input modes a game supports (games spec §2.2): every non-Speed game takes all four. */
export type InputModeId = "touch" | "dwell" | "switch" | "keyboard";

/** One step of an activity: its tier and step, the engine's settings for it and, for skill games, what it shows. */
export interface ActivityStep<S = Record<string, unknown>> {
  tier: Tier;
  step: StepN;
  settings: S;
  /** For the parent panel: what a child who manages this step can do ("Remembers 4 pictures in order"). */
  can_do?: L10n;
  /** Offered only once this tier of another area is open (Opposite Day's colour words need reading, spec §6.3). */
  needs?: { area: Area; tier: Tier };
}

/** The fields every activity has (games spec §2.2): its area, theme world, input modes and steps. */
export interface ActivityMeta {
  area: Area;
  /** The theme world id, or "mixed" for skill games that mix themes. */
  theme: string;
  input_modes: InputModeId[];
  steps: ActivityStep[];
}
export type WorldActivity = Activity & ActivityMeta;

export interface Level {
  id: string;
  n: number;
  emoji: string;
  title: L10n;
  color: "sky" | "leaf" | "sun" | "lavender" | "teal" | "peach";
  activities: WorldActivity[];
}

export type MascotMood = "calm" | "happy" | "curious" | "sleepy" | "wave" | "thinking" | "celebrate";

// ---------- Intake, video library, roadmap (product spec 2026-10-06) ----------
/** "Not sure" is stored as null (spec §5). Everyday abilities: 2 yes · 1 sometimes · 0 not yet. */
export type IntakeValue = string | string[] | number | null;
export type Respondent = "parent" | "therapist" | "together";

export interface IntakeAnswer {
  childId: string;
  /** 1 at sign-up, +1 at every 3-month re-intake. */
  round: number;
  questionId: string;
  value: IntakeValue;
  answeredAt: string;
  respondent: Respondent;
}

export interface IntakeRound {
  childId: string;
  round: number;
  /** "p41" (P1–P41) or the CEO's questionnaire's date (IQ4); missing = "p41". */
  questionnaire?: string;
  startedAt: string;
  completedAt?: string;
}

/** Things a child must not do. P14 / T6 restrictions plus tags the engine derives (standing, high intensity…). */
export type Restriction = "jumping" | "prone" | "neck_flexion" | "single_leg_weight" | "standing" | "walking" | "high_intensity" | "leg_balance" | "mouth_face";
export type BodyArea = "legs" | "arms" | "hands" | "trunk" | "head_neck" | "mouth_face";
/** P33 goals. */
export type GoalKey = "walk" | "hands" | "sit" | "communicate" | "understand" | "eat" | "play_others" | "school" | "memory" | "attention" | "literacy" | "numeracy";
export type AgeBand = "2-4" | "5-8" | "9-12" | "13-20";
export type VideoStatus = "generated" | "changes_requested" | "rejected" | "approved";

export interface VideoVersion {
  /** Live mode: the server's id of this file (apps/api videos table). */
  id?: string;
  url: string;
  /** A picture from the video, for its card. */
  poster?: string;
  durationS: number;
  status: VideoStatus;
  approvedBy?: string;
  approvedAt?: string;
  notes: { by: string; text: string; at: string }[];
}

/** One exercise of the AI-generated, physio-approved library (spec §8). */
export interface ExerciseVideo {
  id: string;
  title: L10n;
  bodyArea: BodyArea;
  goals: GoalKey[];
  gmfcs: FnLevel[];
  ages: AgeBand[];
  /** Home Kit tool the exercise uses, or null. */
  tool: string | null;
  difficulty: 1 | 2 | 3;
  conflicts: Restriction[];
  versions: Partial<Record<Lang, VideoVersion>>;
}

/** What a therapist set (T2–T8). Their answers override the parent's (spec §6). */
export interface TherapistInput {
  gmfcs?: FnLevel;
  restrictions: Restriction[];
  goals: GoalKey[];
  assign: string[];
  exclude: string[];
  legBalanceApproved: boolean;
}

export interface RoadmapDay {
  date: string;
  exercises: { videoId: string; level: 1 | 2 | 3 }[];
  games: { kind: GameKind; minutes: number }[];
}

/** Structured reasons the rules give for each choice; AI (later) only rewords these. */
export interface RoadmapReason {
  slot: "exercise" | "game";
  goal: GoalKey;
  ref: string;
  level: number;
  /** A4.6: the research the AI's pick rests on ("KB-HAND-03: Jackman et al., 2020"); none = the rules' own pick. */
  source?: string;
}

/** The parent's optional answer after Done (spec §8). */
export type Feeling = "easy" | "ok" | "hard";

/** One exercise of a plan day marked done (spec §10). */
export interface TaskDone {
  id: string;
  childId: string;
  roadmapId: string;
  /** 0 = the plan's first day. */
  day: number;
  videoId: string;
  feeling?: Feeling;
  at: string;
}

/** B128: one game of a plan day played to its end from the day page (POST /children/{id}/done-games). */
export interface GameDone {
  id: string;
  childId: string;
  roadmapId: string;
  /** 0 = the plan's first day. */
  day: number;
  /** The game's place among that day's games, 0 = the first. */
  index: number;
  at: string;
}

/** A day the parent paused (sick or very tired child): not missed, the plan moves forward one day (spec §10). */
export interface PausedDay {
  childId: string;
  roadmapId: string;
  /** YYYY-MM-DD. */
  date: string;
}

/** The answer to one day's question (spec §10): 2 = yes, 1 = sometimes or with help, 0 = not yet. */
export interface DailyAnswer {
  childId: string;
  questionId: string;
  /** YYYY-MM-DD: one answer per child per day. */
  date: string;
  value: 0 | 1 | 2;
  at: string;
}

export interface Roadmap {
  id: string;
  childId: string;
  round: number;
  startDate: string;
  /** 28 days. */
  days: RoadmapDay[];
  reasons: RoadmapReason[];
  /** false when health consent was declined: games and Find help only. */
  exercisesAllowed: boolean;
  /** B103: a first plan from the quick start's answers; the round stays open until the full questionnaire is done. */
  quick?: boolean;
  createdAt: string;
}

// ---------- Find help (spec §11) ----------
export type PlaceKind = "state_centre" | "private_clinic" | "specialist";
export type PlaceNeed = "speech" | "movement" | "learning" | "checkup";
export type ReportReason = "wrong_price" | "closed" | "other";

/** A checked place (apps/api PlaceView). Prices in so'm for one session; none for a free state centre. */
export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  region: string;
  district: string;
  address?: string;
  mapUrl?: string;
  lat?: number;
  lng?: number;
  phone?: string;
  telegram?: string;
  languages: string[];
  needs: PlaceNeed[];
  ageMin: number;
  ageMax: number;
  worksWithCp: boolean;
  priceMin?: number;
  priceMax?: number;
  /** YYYY-MM-DD: when our team last checked it by phone. */
  checkedAt: string;
  /** The clinic account that publishes this place's free times (role clinic). */
  clinicId?: string;
  /** Demo only: a made-up place (G2). */
  sample?: boolean;
}

/** A free time a clinic publishes (apps/api Slot): booked in person, online, or either. */
export interface Slot {
  id: string;
  placeId: string;
  startsAt: string;
  minutes: number;
  specialist?: string;
  inPerson: boolean;
  online: boolean;
}

export type BookingMode = "in_person" | "online";
/** A family's booking of one free time (apps/api Booking). The family pays the clinic directly. */
export interface Booking {
  id: string;
  slotId: string;
  childId: string;
  bookedBy: string;
  mode: BookingMode;
  status: "booked" | "confirmed" | "cancelled";
  onlineLink?: string;
  cancelledBy?: "family" | "clinic";
  at: string;
}

/** Home Kit (spec §9, apps/api kits/): the standard box, by courier to an address or for pickup at a partner centre. */
export type KitDelivery = "courier" | "pickup";
export type KitStatus = "placed" | "confirmed" | "shipped" | "delivered" | "cancelled";
export interface KitOrder {
  id: string;
  familyId: string;
  childId: string;
  productSlug: string;
  /** The box's tools and price on the day of the order. */
  items: string[];
  priceSom: number;
  delivery: KitDelivery;
  region: string;
  district: string;
  address?: string;
  pickupPlaceId?: string;
  phone: string;
  /** P17a: allergies to materials (latex, rubber, dyes); "yes" names them. Our team checks the box before sending. */
  allergy: "yes" | "no";
  allergyWhich?: string;
  /** An order with material allergies: our team checked the box's materials before confirming it. */
  allergyChecked?: boolean;
  status: KitStatus;
  statusAt: string;
  createdAt: string;
}
