"use client";

import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useMemo } from "react";
import { ApiError, type ChildAuth, type DB } from "@/lib/api/schema";
import { sel } from "@/lib/api/selectors";
import { sessionStore } from "@/lib/session";
import { useStore } from "@/lib/store";
import { http } from "./http";
import type { ApprovedVideo, ChatOut, ChatSummary, MessageOut, PlanReasons, FeedbackOut, AuditOut, FlagOut, Overview, KitOrderOut, BookingOut, ClinicBooking, ClinicSlot, FreeSlot, MyPlace, PlaceView, CardOut, ChildOut, ClipOut, Helpers, InviteForMe, Consents, DailyOut, FormOut, InUse, InviteOut, PlanOut, PlanStatus, ProfileOut, ProgressOut, ReviewItem, RoundOut, RoundSummary, ShareOut, SharedChild, TherapistProgressOut } from "@/lib/server/types";
import {
  kitOrderFrom, bookingFrom, clinicBookingFrom, myPlaceFrom, placeFrom, slotFrom,
  answersFrom, chatFrom, clipsFrom, dailyFrom, doneFrom, gamesDoneFrom, familyChildFrom, familyConsentsFrom, familyPlanFrom, inUseFrom, pausedFrom, planFrom, planVideosFrom, reviewVideosFrom, shelfFrom, shareFrom, sharedChildFrom, voiceCardFrom,
  auditFrom, userFrom, type BUser,
} from "./map";
import { devicePlay } from "./device";
import { FAMILY, needsOf, partStates, PER_CHILD, type ChildPart, type FamilyPart, type PartState, type PerChild } from "./parts";
import { liveChild } from "./state";
import type { AccessSettings } from "@/lib/playcheck";
import type { Area } from "@/lib/skill";

// Live-mode useDb(): the connected server data, fetched with TanStack Query and shaped like the mock DB, so
// pages and the sel.* rules work unchanged. Each role loads only what its pages read:
// child mode (parent's device or a class device) → the child's own endpoints; parent → their children;
// therapist → one view per linked child.
// B169: a parent page waits only for who is signed in and the children (`loading`). Everything else is asked for by the
// pages that read it (./parts.ts needsOf) and loads behind the page; `db.pending` and `db.failed` say which parts are
// not here, so a block shows its skeleton or "Try again" and never "there is none".

/** A fresh, empty DB each time — never share arrays between snapshots (they get pushed into below). */
const empty = (): DB => ({
  v: 1, auth: { userId: null, child: null }, users: [], familyMembers: [], children: [], consents: [], profiles: [], changes: [], sessions: [],
  events: [], mastery: [], progress: [], wallets: [], assignments: [], careLinks: [], notes: [],
  goals: [], aacEvents: [], aacCards: [], notifications: [], audit: [], flags: [], aiMessages: [], familyPlans: [], places: [], placeReports: [], slots: [], bookings: [], kitOrders: [],
  otp: [], intakeAnswers: [], intakeRounds: [], videos: [], roadmaps: [], tasksDone: [], pausedDays: [], dailyAnswers: [], tries: [], accessProfiles: [], skills: [], playTime: [], therapistProfiles: [], therapistAnswers: [], clipReplies: [], helperInvites: [], feedbackClips: [],
});

const REVIEW_STATUSES = ["waiting_review", "changes_requested", "rejected", "approved"] as const;
/** A family child's data on the new server (apps/api); each round's answers are loaded after the round list. */
const path = (kind: PerChild, id: string) =>
  ({
    consents: `/children/${id}/consents`, rounds: `/children/${id}/intake`, plan: `/children/${id}/plan`, daily: `/children/${id}/daily`,
    cards: `/children/${id}/voice-cards`, shares: `/children/${id}/therapists`, inUse: `/children/${id}/answers-in-use`, clips: `/children/${id}/clips`, bookings: `/children/${id}/bookings`,
    chat: `/children/${id}/assistant/messages`, chats: `/children/${id}/chats`, progress: `/children/${id}/progress`, access: `/children/${id}/access`,
  })[kind];
/** B126: asked for only when the child list says there is one, so there is no 404 to log or retry. */
const ONLY_IF: Partial<Record<PerChild, (c: ChildOut) => boolean>> = { plan: (c) => c.hasPlan, access: (c) => c.hasAccessSettings };
/** "No daily question list loaded" is an answer, not an error to retry. */
const MAY_BE_MISSING: PerChild[] = ["plan", "daily"];

/** The child-mode marker while it's valid (the server's child token lasts 8 h). */
const activeChild = (c: ChildAuth | null) => (c && c.exp > Date.now() ? c : null);

export function useLiveDb(): DB {
  const child = activeChild(useStore(liveChild));
  const pathname = usePathname();

  const me = useQuery({
    queryKey: ["me"],
    queryFn: () =>
      http<BUser>("GET", "/me").catch((e) => {
        if (e instanceof ApiError && e.code === "unauthorized") return null; // signed out (e.g. a class device)
        throw e;
      }),
  });
  const user = me.data ? userFrom(me.data) : null;
  // A new parent before the sign-up step (consent, district) may not read anything yet: the server says 403 (B126).
  const role = user && !(user.role === "parent" && !user.consentVersion) ? user.role : undefined;

  // ---- child mode (B126): a child plays on a signed-in parent's device, read through the parent's session.
  // The server's skill levels choose the step to play; their progress shows the trees, tiers and Speed.
  const playingId = child && role === "parent" ? child.childId : null;
  const skills = useQuery({
    queryKey: ["skills", playingId],
    enabled: !!playingId,
    queryFn: () => http<{ area: string; theta: number; nTrials: number; aim: number | null }[]>("GET", `/children/${playingId}/skills`),
  });
  const device = useStore(devicePlay);
  useEffect(() => {
    // Signed out, or a child of another account on this device: leave child mode.
    if (child && me.isSuccess && role !== "parent") liveChild.set(null);
  }, [child, me.isSuccess, role]);

  // ---- parent (and the family's data stays loaded while a child plays: the same cache, nothing extra)
  const kids = useQuery({ queryKey: ["children"], enabled: role === "parent", queryFn: () => http<ChildOut[]>("GET", "/children") });
  const list = role === "parent" ? (kids.data ?? []) : [];
  const ids = list.map((c) => c.id);
  const need = needsOf(pathname ?? "", playingId);
  const cache = useQueryClient();
  const settled = (queryKey: string[]) => {
    const s = cache.getQueryState(queryKey);
    return s?.data !== undefined || s?.status === "error";
  };
  const mine = (c: ChildOut) => !need.child || need.child === c.id;
  const partSettled = (c: ChildOut, part: ChildPart): boolean => {
    if (part !== "answers") return !(ONLY_IF[part]?.(c) ?? true) || settled([part, c.id]);
    const rounds = cache.getQueryData<RoundSummary[]>(["rounds", c.id]);
    return settled(["rounds", c.id]) && (rounds ?? []).every((r) => cache.getQueryState(["answers", c.id, r.number])?.status !== "pending");
  };
  // The page's main thing is here: now the rest of the page (read from the cache; each of these queries is watched below).
  const second = kids.data !== undefined && list.filter(mine).every((c) => need.now.every((k) => partSettled(c, k)));
  const wants = (c: ChildOut, part: ChildPart) => mine(c) && (need.now.includes(part) || (second && !!need.later?.includes(part)));
  const familyWants = (part: FamilyPart) => role === "parent" && (!!need.familyNow?.includes(part) || (second && !!need.familyLater?.includes(part)));
  const per = useQueries({
    queries: list.flatMap((c) =>
      PER_CHILD.map((kind) => ({
        queryKey: [kind, c.id], // "chat" is refetched by its key after a question (live/api.ts)
        enabled: wants(c, kind) && (ONLY_IF[kind]?.(c) ?? true),
        queryFn: () =>
          http<unknown>("GET", path(kind, c.id)).catch((e) => (MAY_BE_MISSING.includes(kind) && e instanceof ApiError && e.code === "not_found" ? null : Promise.reject(e))),
      })),
    ),
  });
  const perChild = (i: number, kind: PerChild) => per[i * PER_CHILD.length + PER_CHILD.indexOf(kind)]?.data;
  const roundsOf = ids.flatMap((id, i) => ((perChild(i, "rounds") as RoundSummary[] | undefined) ?? []).map((r) => ({ id, n: r.number, on: wants(list[i], "answers") })));
  const answers = useQueries({
    queries: roundsOf.map(({ id, n, on }) => ({ queryKey: ["answers", id, n], enabled: on, queryFn: () => http<RoundOut>("GET", `/children/${id}/intake/${n}`) })),
  });

  // ---- helpers (A8.4): the family this person owns, its helpers and invites; and invites to help another family
  const familyQ = useQuery({ queryKey: ["family-helpers"], enabled: familyWants("family-helpers"), queryFn: () => http<Helpers>("GET", "/family/helpers") });
  // Free or Pro (A7.1): the family this parent owns or helps; none yet before the first child.
  const familyPlan = useQuery({
    queryKey: ["family-plan"],
    enabled: familyWants("family-plan"),
    queryFn: () => http<PlanStatus>("GET", "/family/plan").catch((e) => (e instanceof ApiError && e.code === "no_family" ? null : Promise.reject(e))),
  });
  const helpInvites = useQuery({ queryKey: ["helper-invites"], enabled: familyWants("helper-invites"), queryFn: () => http<InviteForMe[]>("GET", "/me/helper-invites") });

  // ---- Find help (A10.2, A10.4): the places and their free times, only on the Find help pages
  const onHelp = role === "parent" && !child && !!pathname?.startsWith("/parent/help");
  // Also on the Home Kit page: the pickup centres.
  const places = useQuery({ queryKey: ["places"], enabled: !child && familyWants("places"), queryFn: () => http<PlaceView[]>("GET", "/places") });
  // ponytail: one request per place (about 40 at launch); one "free times of these places" address when hundreds.
  const freeTimes = useQueries({
    queries: (onHelp ? (places.data ?? []) : []).map((p) => ({ queryKey: ["slots", p.id], queryFn: () => http<FreeSlot[]>("GET", `/places/${p.id}/slots`) })),
  });

  // ---- Home Kit (A11.1): the family's orders; every member sees them
  const kitOrders = useQuery({
    queryKey: ["kit-orders"],
    enabled: familyWants("kit-orders"),
    queryFn: () => http<KitOrderOut[]>("GET", "/family/kit-orders").catch((e) => (e instanceof ApiError && e.code === "no_family" ? [] : Promise.reject(e))),
  });

  // ---- clinic (A10.3): its own places, their times and bookings
  const clinicPlaces = useQuery({ queryKey: ["clinic-places"], enabled: role === "clinic", queryFn: () => http<MyPlace[]>("GET", "/clinic/places") });
  const clinicViews = useQueries({
    queries: (role === "clinic" ? (clinicPlaces.data ?? []) : []).flatMap((p) => [
      { queryKey: ["clinic-slots", p.id], queryFn: () => http<unknown>("GET", `/clinic/places/${p.id}/slots`) },
      { queryKey: ["clinic-bookings", p.id], queryFn: () => http<unknown>("GET", `/clinic/places/${p.id}/bookings`) },
    ]),
  });


  // ---- B106: which exercises have an approved video, in which languages (the Exercises page, the admin's list)
  const shelf = useQuery({ queryKey: ["videos-approved"], enabled: familyWants("videos-approved") || role === "admin", queryFn: () => http<ApprovedVideo[]>("GET", "/videos") });

  // ---- physiotherapist: the review queue, every status (the page counts each)
  const review = useQueries({
    queries: (role === "physio" ? REVIEW_STATUSES : []).map((st) => ({
      queryKey: ["review", st],
      queryFn: () => http<ReviewItem[]>("GET", `/review/videos?status=${st}`),
    })),
  });

  // ---- admin console
  const ADMIN = ["users", "audit", "flagList", "overview", "kitOrders", "feedback"] as const;
  const adminPath: Record<(typeof ADMIN)[number], string> = {
    users: "/admin/users?limit=500",
    audit: "/admin/audit-logs?limit=200",
    flagList: "/admin/feature-flags",
    overview: "/admin/overview",
    kitOrders: "/admin/kit-orders",
    feedback: "/admin/feedback",
  };
  const admin = useQueries({
    queries: role === "admin" ? ADMIN.map((k) => ({ queryKey: ["admin", k], queryFn: () => http<unknown>("GET", adminPath[k]) })) : [],
  });

  // ---- therapist (apps/api therapists/): shared children, invites, the profile, and per child the form and clips
  const linked = useQuery({ queryKey: ["therapist-children"], enabled: role === "therapist", queryFn: () => http<SharedChild[]>("GET", "/therapist/children") });
  const invites = useQuery({ queryKey: ["therapist-invites"], enabled: role === "therapist", queryFn: () => http<InviteOut[]>("GET", "/therapist/invites") });
  const tprofile = useQuery({
    queryKey: ["therapist-profile"],
    enabled: role === "therapist",
    queryFn: () => http<ProfileOut>("GET", "/therapist/profile").catch((e) => (e instanceof ApiError && e.code === "no_profile" ? null : Promise.reject(e))),
  });
  const shared = role === "therapist" ? (linked.data ?? []) : [];
  const VIEWS = 6; // queries per shared child, in this order: form, clips, chat, chat summary, plan reasons, progress
  const views = useQueries({
    queries: shared.flatMap((c) => [
      { queryKey: ["therapist-form", c.id], enabled: !!tprofile.data, queryFn: () => http<unknown>("GET", `/therapist/children/${c.id}/form`) },
      {
        queryKey: ["therapist-clips", c.id],
        queryFn: () => http<unknown>("GET", `/therapist/children/${c.id}/clips`).catch((e) => (e instanceof ApiError && e.code === "not_found" ? [] : Promise.reject(e))),
      },
      // B31, B33: the therapist's own assistant chat, and the family's chats as topics and warnings only.
      { queryKey: ["chat", c.id], queryFn: () => http<unknown>("GET", `/children/${c.id}/assistant/messages`) },
      { queryKey: ["chat-summary", c.id], queryFn: () => http<unknown>("GET", `/therapist/children/${c.id}/assistant-summary`) },
      {
        queryKey: ["plan-reasons", c.id],
        queryFn: () => http<unknown>("GET", `/therapist/children/${c.id}/plan-reasons`).catch((e) => (e instanceof ApiError && e.code === "not_found" ? null : Promise.reject(e))), // no plan yet
      },
      { queryKey: ["therapist-progress", c.id], queryFn: () => http<unknown>("GET", `/therapist/children/${c.id}/progress`) },
    ]),
  });

  // ---- feature flags. ponytail: the new server has no notifications yet, so the bell stays empty (B126).
  const flags = useQuery({ queryKey: ["flags"], enabled: role === "parent" ? familyWants("flags") : !!role, queryFn: () => http<Record<string, boolean>>("GET", "/flags") });

  // Public pages read who is signed in from the small session store.
  const signedIn = me.isPending ? undefined : (user?.role ?? null);
  useEffect(() => {
    if (signedIn !== undefined && sessionStore.get().role !== signedIn) sessionStore.set({ role: signedIn });
  }, [signedIn]);

  const all = [me, kids, linked, invites, tprofile, familyQ, familyPlan, helpInvites, places, kitOrders, clinicPlaces, flags, skills, shelf, ...per, ...answers, ...review, ...views, ...admin, ...freeTimes, ...clinicViews];
  // Also what failed: a part that fails, or that comes back after "Try again", is redrawn.
  const stamp = all.map((q) => `${q.dataUpdatedAt}${q.isError ? "!" : ""}`).join();
  const waiting = (q: { isPending: boolean; fetchStatus: string }) => q.isPending && q.fetchStatus !== "idle"; // not a query left off
  // Only what decides where to go (B169). No answer at all about who is signed in, or which children there are, is never
  // read as "signed out" or "no child yet": the page keeps waiting and offers "Reload" (components/Waiting.tsx).
  const loading =
    me.data === undefined ||
    (role === "parent" && kids.data === undefined) ||
    (!!playingId && waiting(skills)) ||
    (role === "clinic" && (clinicPlaces.isPending || clinicViews.some((q) => q.isPending))) ||
    (role === "physio" && review.some((q) => q.isPending)) ||
    (role === "therapist" && (linked.isPending || tprofile.isPending || views.some((q) => q.isPending && q.fetchStatus !== "idle")));

  return useMemo(() => {
    const db: DB = { ...empty(), loading, auth: { userId: user?.id ?? null, child } };
    if (user) {
      db.users = [user];
      db.flags = Object.entries(flags.data ?? {}).map(([key, enabled]) => ({ key, enabled, description: "" }));
    }

    if (role === "parent") {
      const stateOf = (q: { data?: unknown; isError: boolean } | undefined): PartState => ({ has: q?.data !== undefined, error: !!q?.isError });
      ids.forEach((id, i) => {
        // B127: a part that failed shows its own error with "Try again"; the rest of the page still works. B169: a part
        // not here yet is named too. A part the child list says does not exist (ONLY_IF) is known: there is none.
        const s = partStates(
          (kind) => (ONLY_IF[kind]?.(list[i]) === false ? { has: true, error: false } : stateOf(per[i * PER_CHILD.length + PER_CHILD.indexOf(kind)])),
          roundsOf.flatMap((r, k) => (r.id === id ? [stateOf(answers[k])] : [])),
        );
        (db.pending ??= {})[id] = s.pending;
        (db.failed ??= {})[id] = s.failed;
        // The play check's settings (B126) change the access mode and the games' floors, as in the demo.
        const access = perChild(i, "access") as AccessSettings | undefined;
        const c = familyChildFrom(list[i], access);
        // The cloud shop's colours and stickers chosen in child mode, kept on this device.
        const played = device[id];
        if (played) c.equipped = { ...c.equipped, ...played.equipped };
        db.children.push(c);
        if (access) db.accessProfiles.push({ childId: id, ...access, helpedByAdult: false, at: "" });
        if (played) {
          db.progress.push(...played.progress);
          db.wallets.push({ childId: id, coins: played.coins, stars: played.stars, owned: played.owned });
          if (played.played.date) db.playTime.push({ childId: id, date: played.played.date, seconds: played.played.seconds });
        }
      });
      const family: [FamilyPart, PartState[]][] = [
        ["family-helpers", [stateOf(familyQ)]], ["helper-invites", [stateOf(helpInvites)]], ["family-plan", [stateOf(familyPlan)]], ["kit-orders", [stateOf(kitOrders)]],
        ["flags", [stateOf(flags)]], ["videos-approved", [stateOf(shelf)]],
        // One place whose free times do not load does not take the others away: it is listed without them, as before.
        ["places", [stateOf(places), ...freeTimes.map((q) => ({ has: q.data !== undefined || q.isError, error: false }))]],
      ];
      const missing = (xs: PartState[]) => xs.some((x) => !x.has);
      const broken = (xs: PartState[]) => xs.some((x) => !x.has && x.error);
      (db.pending ??= {})[FAMILY] = family.filter(([, xs]) => missing(xs) && !broken(xs)).map(([k]) => k);
      (db.failed ??= {})[FAMILY] = family.filter(([, xs]) => broken(xs)).map(([k]) => k);
      if (playingId && skills.data)
        db.skills.push(...skills.data.map((s) => ({ childId: playingId, area: s.area as Area, theta: s.theta, n: s.nTrials, aim: s.aim })));
    }
    // Child mode only for a child of this signed-in parent (sel.childAuth reads the marker, as the demo's child token).
    if (child && !(playingId && ids.includes(playingId))) db.auth.child = null;

    if (role === "parent") {
      // The owner of their own family (the server says which), a helper in any other family their children come from.
      const own = familyQ.data?.familyId ?? null;
      if (own) db.familyMembers.push({ familyId: own, userId: user!.id, role: "owner" });
      const kitFamily = own ?? kids.data?.[0]?.familyId;
      if (kitFamily) db.kitOrders.push(...(kitOrders.data ?? []).map((o) => kitOrderFrom(kitFamily, o)));
      for (const familyId of new Set((kids.data ?? []).map((k) => k.familyId)))
        if (familyId !== own) db.familyMembers.push({ familyId, userId: user!.id, role: "helper" });
      const planFamily = sel.familyOf(db, user!.id); // GET /family/plan answers for this one
      if (planFamily && familyPlan.data) db.familyPlans.push(familyPlanFrom(planFamily, familyPlan.data));
      for (const h of familyQ.data?.helpers ?? []) {
        db.users.push({ ...user!, id: h.userId, name: h.name ?? "", email: h.email ?? undefined, phone: h.phone ?? undefined }); // only name and contact are shown
        if (own) db.familyMembers.push({ familyId: own, userId: h.userId, role: "helper" });
      }
      if (own) db.helperInvites.push(...(familyQ.data?.invites ?? []).map((i) => ({ id: i.id, familyId: own, email: i.email ?? undefined, phone: i.phone ?? undefined, at: i.expiresAt })));
      db.helperInvites.push(...(helpInvites.data ?? []).map((i) => ({ id: i.id, familyId: `invite-${i.id}`, email: user!.email, phone: user!.phone, at: i.expiresAt, ownerName: i.ownerName ?? "" })));
      ids.forEach((id, i) => {
        const consents = perChild(i, "consents") as Consents | undefined;
        const rounds = (perChild(i, "rounds") as RoundSummary[] | undefined) ?? [];
        const plan = perChild(i, "plan") as PlanOut | null | undefined;
        if (consents) db.consents.push(...familyConsentsFrom(id, consents));
        db.aacCards.push(...((perChild(i, "cards") as CardOut[] | undefined) ?? []).map((c) => voiceCardFrom(id, c)));
        db.careLinks.push(...((perChild(i, "shares") as ShareOut[] | undefined) ?? []).map((l) => shareFrom(id, l)));
        const inUse = perChild(i, "inUse") as InUse | undefined;
        if (inUse) (db.answersInUse ??= {})[id] = inUseFrom(inUse);
        const clips = clipsFrom(id, (perChild(i, "clips") as ClipOut[] | undefined) ?? []);
        (db.clips ??= []).push(...clips.clips);
        db.clipReplies.push(...clips.replies);
        for (const b of (perChild(i, "bookings") as BookingOut[] | undefined) ?? []) {
          const { booking, slot } = bookingFrom(id, user!.id, b);
          db.bookings.push(booking);
          if (!db.slots.some((s) => s.id === slot.id)) db.slots.push(slot);
        }
        db.aiMessages.push(...chatFrom(id, user!.id, (perChild(i, "chat") as MessageOut[] | undefined) ?? []));
        const chatList = perChild(i, "chats") as ChatOut[] | undefined;
        if (chatList) (db.chatList ??= {})[id] = chatList.map((c) => ({ userId: c.userId, name: c.name ?? "", messages: c.messages, at: c.lastAt }));
        const progress = perChild(i, "progress") as ProgressOut | undefined;
        if (progress) (db.skillProgress ??= {})[id] = progress.areas;
        const daily = perChild(i, "daily") as DailyOut | null | undefined;
        if (daily) db.dailyAnswers.push(...dailyFrom(id, daily));
        db.intakeRounds.push(...rounds.map((r) => ({ childId: id, round: r.number, questionnaire: r.questionnaire, startedAt: r.startedAt, completedAt: r.completedAt ?? undefined })));
        // No finished round: the plan belongs to the open one. A quick plan (B103), or a round that was opened again
        // because its health answers were deleted (B186).
        const finished = rounds.filter((r) => r.completedAt).at(-1) ?? rounds.at(-1);
        if (plan && finished) {
          db.roadmaps.push(planFrom(id, finished.number, plan));
          db.tasksDone.push(...doneFrom(id, plan));
          (db.gamesDone ??= []).push(...gamesDoneFrom(id, plan));
          db.pausedDays.push(...pausedFrom(id, plan));
          for (const v of planVideosFrom(plan)) if (!db.videos.some((x) => x.id === v.id)) db.videos.push(v);
        }
      });
      for (const p of places.data ?? []) {
        db.places.push(placeFrom(p));
        if (p.reported) db.placeReports.push({ placeId: p.id, userId: user!.id, reason: "other", at: "" });
      }
      (places.data ?? []).forEach((p, k) => {
        // A time free again after a cancelled booking: its free version says which ways it can be booked.
        for (const s of freeTimes[k]?.data ?? []) db.slots = [...db.slots.filter((x) => x.id !== s.id), slotFrom(p.id, s)];
      });
      roundsOf.forEach(({ id }, k) => {
        const r = answers[k]?.data;
        if (r) db.intakeAnswers.push(...answersFrom(id, r));
      });
    }

    if (role === "clinic" && user) {
      (clinicPlaces.data ?? []).forEach((p, k) => {
        db.places.push(myPlaceFrom(p, user.id));
        db.slots.push(...((clinicViews[k * 2]?.data as ClinicSlot[] | undefined) ?? []).map((s) => slotFrom(p.id, s)));
        for (const b of (clinicViews[k * 2 + 1]?.data as ClinicBooking[] | undefined) ?? []) {
          const { booking, slot, child, parent } = clinicBookingFrom(b);
          db.bookings.push(booking);
          if (!db.slots.some((s) => s.id === slot.id)) db.slots.push(slot);
          db.children.push(child);
          db.users.push(parent);
        }
      });
    }

    if (role === "physio") db.videos = reviewVideosFrom(review.flatMap((q) => q.data ?? []));
    if ((role === "parent" || role === "admin") && shelf.data) db.videos = shelfFrom(shelf.data, db.videos);

    if (role === "admin" && user && admin.some((q) => q.data)) {
      const at = (k: (typeof ADMIN)[number]) => admin[ADMIN.indexOf(k)]?.data;
      db.users = ((at("users") as BUser[] | undefined) ?? []).map(userFrom);
      if (!db.users.some((u) => u.id === user.id)) db.users.push(user);
      db.audit = ((at("audit") as AuditOut[] | undefined) ?? []).map(auditFrom);
      db.feedback = ((at("feedback") as FeedbackOut[] | undefined) ?? []).map((f) => ({ id: f.id, userId: null, email: f.email, phone: f.phone, name: f.name, page: f.page, text: f.text, at: f.createdAt }));
      db.flags = ((at("flagList") as FlagOut[] | undefined) ?? []).map((f) => ({ key: f.key, enabled: f.enabled, description: f.description }));
      db.kitOrders = ((at("kitOrders") as KitOrderOut[] | undefined) ?? []).map((o) => kitOrderFrom("", o));
      const ov = at("overview") as Overview | undefined;
      if (ov)
        db.adminStats = {
          users: ov.users, children: ov.children, paying: ov.paying, sessions: ov.sessionsWeek, aiByRole: ov.aiQuestionsByRole, aiByDay: ov.aiQuestionsByDay,
          health: { db: ov.health.database, redis: ov.health.redis },
        };
    }

    if (role === "therapist" && user) {
      for (const i of invites.data ?? [])
        db.careLinks.push({ id: i.id, childId: "", childName: i.childName, kind: "therapist", email: user.email, phone: user.phone, status: "invited", code: i.id, createdAt: i.expiresAt });
      if (tprofile.data) {
        db.therapistProfiles.push({ userId: user.id, profession: tprofile.data.profession, workplace: tprofile.data.workplace });
        user.name = tprofile.data.name;
      }
      db.clips = [];
      shared.forEach((c, k) => {
        db.children.push(sharedChildFrom(c));
        db.careLinks.push({ id: `link-${c.id}`, childId: c.id, kind: "therapist", professionalId: user.id, status: "active", code: "", createdAt: c.sharedSince });
        db.consents.push({ id: `therapist-${c.id}`, childId: c.id, scope: "therapist_sharing", version: "", grantedBy: "", grantedAt: "" });
        const form = views[k * VIEWS]?.data as FormOut | undefined;
        if (form) db.therapistAnswers.push({ childId: c.id, therapistId: user.id, answers: form.answers, at: "" });
        if (form) (db.notAsked ??= {})[c.id] = form.notAsked ?? [];
        const clips = clipsFrom(c.id, (views[k * VIEWS + 1]?.data as ClipOut[] | undefined) ?? []);
        db.clips!.push(...clips.clips);
        db.clipReplies.push(...clips.replies);
        db.aiMessages.push(...chatFrom(c.id, user.id, (views[k * VIEWS + 2]?.data as MessageOut[] | undefined) ?? []));
        const summary = views[k * VIEWS + 3]?.data as ChatSummary | undefined;
        if (summary) (db.chatSummaries ??= {})[c.id] = summary;
        const why = views[k * VIEWS + 4]?.data as PlanReasons | null | undefined;
        type Why = NonNullable<DB["planReasons"]>[string];
        if (why) (db.planReasons ??= {})[c.id] = { ...why, reasons: why.reasons.map((r) => ({ ...r, source: r.source ?? undefined })) as Why["reasons"] };
        const progress = views[k * VIEWS + 5]?.data as TherapistProgressOut | undefined;
        if (progress) (db.skillProgress ??= {})[c.id] = progress.areas;
        // The server lists clips only with the movement-videos consent.
        if (clips.clips.length) db.consents.push({ id: `videos-${c.id}`, childId: c.id, scope: "movement_videos", version: "", grantedBy: "", grantedAt: "" });
      });
    }
    return db;
    // `stamp` changes exactly when any query's data changes, or a query fails.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp, child, role, loading, device]);
}
