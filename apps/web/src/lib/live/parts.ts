// B169 (2.3, 2.4): which parts of the data each page needs. The page gate waits only for who is signed in and the
// children; every part loads behind the page, and only where a page reads it. Pure, so it is tested without a browser.

/** One address per child (live/db.ts `path`). */
export const PER_CHILD = ["consents", "rounds", "plan", "daily", "cards", "shares", "inUse", "clips", "bookings", "chat", "chats", "progress", "access"] as const;
export type PerChild = (typeof PER_CHILD)[number];
/** What a block can ask for about a child; "answers" are read per questionnaire round. */
export type ChildPart = PerChild | "answers";
/** One address for the whole family or person; kept in `db.pending` and `db.failed` under FAMILY, next to the children. */
export type FamilyPart = "family-helpers" | "helper-invites" | "family-plan" | "kit-orders" | "flags" | "videos-approved" | "places";
export const FAMILY = "family";

export interface Needs {
  /** Only this child, when the address names one. */
  child?: string;
  now: readonly ChildPart[];
  /** Asked for after `now` is here, so a slow phone draws the page's main thing first. */
  later?: readonly ChildPart[];
  familyNow?: readonly FamilyPart[];
  familyLater?: readonly FamilyPart[];
}

const PLAN = ["plan", "rounds"] as const;
/** Why a plan has no exercises (gamesOnlyKey), "Make the plan more exact". */
const WHY = ["consents", "answers"] as const;
const EVERYTHING: readonly ChildPart[] = [...PER_CHILD, "answers"];
const NOTHING: Needs = { now: [] };

/**
 * What the page at this address reads. While a child plays, only that child's play data. A parent page that is not
 * listed gets everything: slower, but a block on it never waits for a part nobody asked for.
 */
export function needsOf(path: string, playing: string | null = null): Needs {
  const [, area, page, a, b] = path.split("/");
  if (playing) return { child: playing, now: ["progress", "access", "cards"], familyNow: ["family-plan"] };
  if (area === "demo") return { now: [], familyNow: ["family-plan"] };
  if (area !== "parent") return NOTHING; // login, /play before a child is chosen, /play/check: the list of children is enough
  switch (page) {
    case undefined:
    case "":
      // B233: the button, and why there is none. Then how many questions are left (B258, B260).
      return { now: PLAN, later: WHY, familyNow: ["family-plan"], familyLater: ["helper-invites", "videos-approved"] };
    case "day":
      return { child: a, now: [...PLAN, "access"], familyNow: ["family-plan", "videos-approved"] };
    case "week":
      return { now: [...PLAN, "daily"], later: ["consents", "clips"], familyLater: ["family-plan", "family-helpers", "helper-invites", "videos-approved"] };
    case "plan":
      return a
        ? { child: a, now: [...PLAN, ...WHY], later: ["clips"], familyNow: ["family-plan", "videos-approved"] }
        : { now: [...PLAN, ...WHY, "access"], later: ["inUse", "clips"], familyNow: ["family-plan"] };
    case "child":
      return {
        child: a,
        now: [...PLAN, ...WHY, "access"],
        later: ["inUse", "clips", "progress", "cards", "shares", "chats", "daily"],
        familyNow: ["family-helpers", "family-plan"],
      };
    case "children":
      // The questionnaire starts from the saved answers. The child is in the query string, or is added on the way, so
      // these four are read for every child (at most three).
      return a === "new" && !b ? { now: [...PLAN, ...WHY] } : { now: EVERYTHING };
    case "games":
      return { now: PLAN, familyNow: ["family-plan"] };
    case "levels":
      return { now: ["progress"], familyNow: ["family-plan"] };
    case "exercises":
      return { now: [...PLAN, ...WHY], familyNow: ["videos-approved"] };
    case "assistant":
      return { now: ["chat"], familyNow: ["flags"] };
    case "help":
      return a ? { now: ["bookings"], familyNow: ["places"] } : { now: ["bookings", "rounds", "answers"], familyNow: ["places"] };
    case "kit":
      return { now: [], familyNow: ["family-helpers", "kit-orders", "places"] };
    case "billing":
      return { now: [], familyNow: ["family-plan", "family-helpers"] };
    case "reports":
      return { now: ["consents"], familyNow: ["flags"] };
    case "account":
    case "more":
      return NOTHING;
    default:
      return { now: EVERYTHING, familyNow: ["family-helpers", "helper-invites", "family-plan", "kit-orders", "flags", "videos-approved", "places"] };
  }
}

/** The cache keys behind one part, for "Try again" (live/api.ts reload). */
export function keysOf(childId: string, part: string): string[][] {
  if (childId === FAMILY) return part === "places" ? [["places"], ["slots"]] : [[part]];
  if (part === "plan") return [["plan", childId], ["rounds", childId]];
  if (part === "answers") return [["rounds", childId], ["answers", childId]];
  return [[part, childId]];
}

export interface PartState {
  /** There is data (also an answer that says "none"). */
  has: boolean;
  error: boolean;
}

/**
 * A child's parts that are not here yet, and those that failed. "Not here yet" must never look like "there is none":
 * a plan is only known together with its round, and answers only with the list of rounds. A part that was read once
 * stays on screen when reading it again fails.
 */
export function partStates(state: (part: PerChild) => PartState, answers: PartState[]): { pending: ChildPart[]; failed: ChildPart[] } {
  const worst = (xs: PartState[]) => (xs.some((x) => !x.has && x.error) ? "failed" : xs.some((x) => !x.has) ? "pending" : "here");
  const all: [ChildPart, ReturnType<typeof worst>][] = [
    ...PER_CHILD.map((k): [ChildPart, ReturnType<typeof worst>] => [k, worst(k === "plan" ? [state("plan"), state("rounds")] : [state(k)])]),
    ["answers", worst([state("rounds"), ...answers])],
  ];
  return { pending: all.filter(([, s]) => s === "pending").map(([k]) => k), failed: all.filter(([, s]) => s === "failed").map(([k]) => k) };
}
