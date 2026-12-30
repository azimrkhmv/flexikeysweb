"use client";

import { ApiError } from "@/lib/api/schema";
import { SHOP_BY_ID } from "@/content/shop";
import { sessionStore } from "@/lib/session";
import { STEPS, type Answers } from "@/content/intake";
import { isHealthQuestion, Q_BY_ID } from "@/content/questionnaire";
import type { AssistantAnswer, KitOrderOut, BookingOut, ClinicSlot, CardOut, ChildOut, ClipOut, ClipUpload, ConsentKind, Consents, DoneOut, GameDoneOut, EmailStarted, FormOut, PlanOut, PlanStatus, ReviewItem, QuestionnaireOut, RoundOut, RoundSummary, ShareOut, UploadLink } from "@/lib/server/types";
import type { Profession, TherapistAnswers } from "@/content/therapist";
import type { Lang } from "@/lib/translate";
import type { AacCustomCard, AdaptationChange, KitStatus, BookingMode, ReportReason, Slot, Child, ChildSupport, ConsentScope, Feeling, GameDone, InputProfile, InteractionEvent, Roadmap, TaskDone, User, UserStatus, VideoStatus } from "@/lib/types";
import { queryClient } from "./client";
import { http, putFile } from "./http";
import { keysOf } from "./parts";
import { bookingFrom, kitOrderFrom, slotFrom, CONSENT_KIND, familyChildFrom, planFrom, planStatusFrom, shareFrom, userFrom, type BGoal, type BUser } from "./map";
import { liveChild } from "./state";
import { playOf, rewardFor, updatePlay } from "./device";
import { KIT } from "@/content/kits";
import { LEVEL_BY_ID } from "@/content/levels";
import type { KitOrderInput } from "@/lib/api/kits";
import type { TelegramFinished } from "@/lib/api/auth";
import type { childrenApi } from "@/lib/api/children";
import { localDate } from "@/lib/api/schema";
import { ownWordsHints } from "@/lib/hints";
import type { AccessSettings } from "@/lib/playcheck";
import { GAME_LIMIT_MIN } from "@/lib/roadmap";
import type { Area } from "@/lib/skill";
import type { TryRecord } from "@/lib/tries";

type MockExport = Awaited<ReturnType<typeof childrenApi.exportChild>>;
/** POST and PATCH /children/{id}/game-sessions (apps/api play/router.py SessionOut). */
type GameSessionOut = { id: string; day: string; secondsPlayed: number; secondsLeftToday: number };

// Live implementations of the connected api.* calls — same signatures and return shapes as the mock in
// lib/api/, so pages don't change. After a write, cached reads are refetched.

const CHILD_TOKEN_MS = 8 * 3600_000;
const refetch = () => queryClient.invalidateQueries();
const CONSENT_FIELD: Record<ConsentKind, keyof Consents> = { health: "health", movement_videos: "movementVideos", therapist_share: "therapistShare", voice_recording: "voiceRecording" };
const id = () => crypto.randomUUID();
/** Answers the server stores: every question, plus the P39 voice note and kept hints (apps/api intake/rules.py). */
const QUESTION_IDS = new Set([...STEPS.flatMap((s) => s.questions.map((q) => q.id)), "P39_voice", "P39_hints"]);

async function signedIn(): Promise<User> {
  const raw = await http<BUser>("GET", "/me");
  const me = userFrom(raw);
  // Seed the cache with who is signed in: a cached `null` ("signed out") would otherwise survive
  // until some page refetches it, and the next page would bounce back to /login.
  queryClient.setQueryData(["me"], raw);
  await refetch();
  sessionStore.set({ role: me.role });
  return me;
}

/** A booking changes the child's bookings and the place's free times. */
const refetchBookings = (childId: string) =>
  Promise.all([queryClient.invalidateQueries({ queryKey: ["bookings", childId] }), queryClient.invalidateQueries({ queryKey: ["slots"] })]);


export const liveApi = {
  // ------------------------------------------------------------ auth (email + a code, B124)
  /** POST /auth/email/start (B124) — while email is simulated the server returns the code (shown on screen). */
  async requestCode(rawEmail: string, uiLang?: Lang) {
    const r = await http<EmailStarted>("POST", "/auth/email/start", { email: rawEmail.trim(), lang: uiLang });
    return { email: r.email, resendAfterMs: r.resendAfterMs, demoCode: r.demoCode ?? "" };
  },
  /** POST /auth/email/verify — sets the session cookies; a new email becomes a parent with a new family. */
  async verifyCode(rawEmail: string, code: string, uiLang: Lang, invite?: string) {
    const r = await http<{ isNew: boolean }>("POST", "/auth/email/verify", { email: rawEmail.trim(), code: code.trim(), lang: uiLang, inviteCode: invite || null });
    return { user: await signedIn(), isNew: r.isNew };
  },
  /** GET /auth/methods (B168, B231) — the Telegram and Google buttons show only when the server has them on. */
  async authMethods() {
    return http<{ email: boolean; telegram: boolean; google: boolean }>("GET", "/auth/methods");
  },
  /** POST /auth/google/finish (B231) — the ticket from /login/google?ticket=…; sets the session cookies. */
  async googleFinish(ticket: string, uiLang: Lang) {
    const r = await http<{ isNew: boolean }>("POST", "/auth/google/finish", { ticket, lang: uiLang });
    return { user: await signedIn(), isNew: r.isNew };
  },
  /** POST /auth/telegram/finish (B168) — the ticket from /login/telegram?ticket=…; sets the session cookies. Signed
   *  in already (an email parent who chose "I have an account")? Then Telegram is attached to that account. */
  async telegramFinish(ticket: string, uiLang: Lang, opts: { create?: boolean; invite?: string | null } = {}): Promise<TelegramFinished> {
    const r = await http<{ needsChoice?: boolean; name?: string; isNew?: boolean }>("POST", "/auth/telegram/finish", {
      ticket,
      lang: uiLang,
      create: !!opts.create,
      inviteCode: opts.invite || null,
    });
    if (r.needsChoice) return { needsChoice: true, name: r.name ?? "" };
    return { user: await signedIn(), isNew: !!r.isNew };
  },
  /** DELETE /auth/telegram (B168) — refused (last_sign_in_method) when Telegram is the only way in. */
  async unlinkTelegram() {
    await http("DELETE", "/auth/telegram");
    await queryClient.invalidateQueries({ queryKey: ["me"] });
    return true;
  },
  /** POST /auth/second-step — an admin's code from the authenticator app (A13.1). */
  async verifySecondStep(code: string) {
    await http("POST", "/auth/second-step", { code: code.trim() });
    return signedIn();
  },
  /** PATCH /me/signup — basic consent, city and district: required before anything else. */
  async completeSignup(input: { name: string; region: string; district: string; consent: boolean; ref?: string | null }) {
    await http("PATCH", "/me/signup", input);
    await signedIn();
    return true;
  },
  async logout() {
    await http("POST", "/auth/logout", {}).catch(() => {});
    liveChild.set(null);
    sessionStore.set({ role: null });
    queryClient.clear();
    return true;
  },
  async logoutAll() {
    await http("POST", "/auth/logout-all", {}).catch(() => {});
    return liveApi.logout();
  },
  async deleteMe() {
    await http("DELETE", "/me");
    liveChild.set(null);
    sessionStore.set({ role: null });
    queryClient.clear();
    return true;
  },
  async updateMe(patch: Partial<Pick<User, "name" | "uiLang">> & { region?: string }) {
    await http("PATCH", "/me", { name: patch.name, lang: patch.uiLang, region: patch.region });
    await refetch();
    return true;
  },

  // ------------------------------------------------------------ children & consent
  /** PATCH /children/{id} — name and language are the child's own fields; avatar, play-screen language and access
   *  mode are its prefs (B126). A new birth year keeps the day and month of the date the questions gave. */
  async updateChild(childId: string, patch: Partial<Pick<Child, "name" | "birthYear" | "learningLang" | "uiLang" | "avatar" | "access">>) {
    const before = queryClient.getQueryData<ChildOut[]>(["children"])?.find((c) => c.id === childId);
    const birthDate = patch.birthYear && before && Number(before.birthDate.slice(0, 4)) !== patch.birthYear ? `${patch.birthYear}${before.birthDate.slice(4)}` : undefined;
    await http("PATCH", `/children/${childId}`, {
      name: patch.name,
      lang: patch.learningLang,
      birthDate,
      prefs: { avatar: patch.avatar, uiLang: patch.uiLang, access: patch.access },
    });
    await queryClient.invalidateQueries({ queryKey: ["children"] });
    return true;
  },
  /** PATCH /children/{id} {prefs: {support}} — the support card (B126). */
  async updateSupport(childId: string, support: ChildSupport) {
    await http("PATCH", `/children/${childId}`, { prefs: { support } });
    await queryClient.invalidateQueries({ queryKey: ["children"] });
    return true;
  },
  /** "In your own words" hints (spec P39): the same keyword rule as the demo; the parent confirms each one. */
  async ownWordsHints(text: string) {
    return ownWordsHints(text);
  },
  /** B127: "Try again" on blocks that did not load: those parts of the child's data (or of the family's) are asked for
   *  again. The plan needs its rounds and the answers are read per round, so those go together (live/parts.ts). */
  async reload(childId: string, part: string) {
    await Promise.all(keysOf(childId, part).map((queryKey) => queryClient.refetchQueries({ queryKey, type: "active", predicate: (q) => q.state.data === undefined })));
    return true;
  },
  async deleteChild(childId: string) {
    await http("DELETE", `/children/${childId}`);
    queryClient.removeQueries({ predicate: (q) => q.queryKey.includes(childId) });
    await refetch();
    return true;
  },
  /** GET /children/{id}/export (A12.1): the server's own format; the page only saves it as a JSON file. */
  async exportChild(childId: string): Promise<MockExport> {
    return http<MockExport>("GET", `/children/${childId}/export`);
  },
  // ------------------------------------------------------------ video files (admin) and their review (spec §8, rule 3)
  /** GET /videos/{id}?lang= — a short-lived link to watch an approved video (B106). */
  async watchVideo(exerciseId: string, lang: Lang) {
    return (await http<{ watchUrl: string }>("GET", `/videos/${exerciseId}?lang=${lang}`)).watchUrl;
  },
  /** POST /admin/videos/upload-link, the file straight to storage, then POST /admin/videos: it waits for review. */
  async uploadVideo(exerciseId: string, lang: Lang, file: Blob, picture: Blob | null = null) {
    const which = { exerciseId, lang };
    const link = await http<UploadLink>("POST", "/admin/videos/upload-link", which);
    await putFile(link.uploadUrl, file, "video/mp4");
    // Before the video is registered: the server looks for the picture then. Without one the card has a plain button.
    if (picture) await putFile(link.posterUploadUrl, picture, "image/jpeg").catch(() => undefined);
    await http("POST", "/admin/videos", { ...which, storageKey: link.storageKey });
    await queryClient.invalidateQueries({ queryKey: ["review"] });
    return true;
  },
  /** POST /review/videos/{id} — the server's id of this language file comes from the review queue. */
  async reviewVideo(exerciseId: string, lang: Lang, status: Exclude<VideoStatus, "generated">, note: string) {
    const items = queryClient.getQueriesData<ReviewItem[]>({ queryKey: ["review"] }).flatMap(([, d]) => d ?? []);
    const file = items.find((v) => v.exerciseId === exerciseId && v.lang === lang);
    if (!file) throw new ApiError("not_found");
    await http("POST", `/review/videos/${file.id}`, { decision: status, note: note.trim() || null });
    await queryClient.invalidateQueries({ queryKey: ["review"] });
    return true;
  },

  // ------------------------------------------------------------ Today (spec §8, §10; A5.3–A5.5)
  /** POST /children/{id}/done — one tap; twice = once. */
  async markDone(childId: string, day: number, videoId: string): Promise<TaskDone> {
    const d = await http<DoneOut>("POST", `/children/${childId}/done`, { day, exerciseId: videoId });
    await queryClient.invalidateQueries({ queryKey: ["plan", childId] });
    const roadmapId = queryClient.getQueryData<PlanOut>(["plan", childId])?.id ?? "";
    return { id: d.id, childId, roadmapId, day: d.day, videoId: d.exerciseId, feeling: d.feeling ?? undefined, at: d.doneOn };
  },
  /** POST /children/{id}/done-games — B128: a game of a plan day played to its end from the day page. */
  async markGameDone(childId: string, day: number, index: number): Promise<GameDone> {
    const d = await http<GameDoneOut>("POST", `/children/${childId}/done-games`, { day, index });
    await queryClient.invalidateQueries({ queryKey: ["plan", childId] });
    const roadmapId = queryClient.getQueryData<PlanOut>(["plan", childId])?.id ?? "";
    return { id: d.id, childId, roadmapId, day: d.day, index: d.index, at: d.doneOn };
  },
  /** PATCH /children/{id}/done/{doneId} — the optional easy / OK / hard. */
  async rateDone(childId: string, doneId: string, feeling: Feeling) {
    await http("PATCH", `/children/${childId}/done/${doneId}`, { feeling });
    await queryClient.invalidateQueries({ queryKey: ["plan", childId] });
    return undefined;
  },
  /** POST /children/{id}/pause — the plan moves forward one day. */
  async pauseToday(childId: string) {
    await http("POST", `/children/${childId}/pause`);
    await queryClient.invalidateQueries({ queryKey: ["plan", childId] });
    return undefined;
  },
  /** DELETE /children/{id}/pause — undo today's pause. */
  async resumeToday(childId: string) {
    await http("DELETE", `/children/${childId}/pause`);
    await queryClient.invalidateQueries({ queryKey: ["plan", childId] });
    return undefined;
  },
  /** PUT /children/{id}/daily — today's question; can be changed today. */
  async answerDaily(childId: string, questionId: string, value: 0 | 1 | 2) {
    await http("PUT", `/children/${childId}/daily`, { questionId, value });
    await queryClient.invalidateQueries({ queryKey: ["daily", childId] });
    return undefined;
  },

  /** PUT /children/{id}/consents/{kind} — owner only. "core" is the basic consent every family gave at sign-up. */
  async setConsent(childId: string, scope: ConsentScope, granted: boolean) {
    if (scope === "core") {
      if (!granted) throw new ApiError("core_consent_required_use_delete");
      return true;
    }
    const kind = CONSENT_KIND[scope];
    if (!kind) return true; // ai_processing: the live server's assistant needs no consent of its own (B126); not offered

    await http("PUT", `/children/${childId}/consents/${kind}`, { granted });
    // B169: kept even when the read below gets no answer: the questions must not ask again, nor drop health answers.
    queryClient.setQueryData<Consents>(["consents", childId], (c) => c && { ...c, [CONSENT_FIELD[kind]]: granted });
    await refetch(); // a withdrawn health consent also changes the saved answers and the plan
    return true;
  },

  // ------------------------------------------------------------ parent questions (spec §5)
  /** GET /intake/questionnaire — the question set a new child's first round asks (the server decides). */
  async intakeQuestionnaire() {
    return (await http<QuestionnaireOut>("GET", "/intake/questionnaire")).active;
  },
  /** POST /children from the first question step (P1–P3, P8; or A1–A3 of the CEO's questionnaire), then its answers. */
  async createChildFromIntake(answers: Answers, uiLang: Lang) {
    const name = String(answers.P1 ?? answers.A1 ?? "").trim();
    const birthDate = String(answers.P2 ?? answers.A2 ?? "");
    if (!name) throw new ApiError("name_required");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate > new Date().toISOString().slice(0, 10)) throw new ApiError("invalid_date");
    const c = await http<ChildOut>("POST", "/children", { name, birthDate, sex: answers.P3 ?? answers.A3, color: typeof answers.P8 === "string" ? answers.P8 : null, lang: uiLang });
    queryClient.setQueryData<ChildOut[]>(["children"], (kids) => [...(kids ?? []).filter((k) => k.id !== c.id), c]); // B169: on the list at once
    await liveApi.saveAnswers(c.id, 1, answers);
    return familyChildFrom(c);
  },
  /** PUT /children/{id}/intake/{round} — saves as the parent goes. Only real questions go to the server; health
   *  questions only with the health consent (the server refuses them otherwise). */
  async saveAnswers(childId: string, round: number, answers: Answers) {
    // B169: the consents load behind the page now; not here yet must not drop the parent's health answers in silence.
    const health =
      Object.keys(answers).some(isHealthQuestion) &&
      (await queryClient.ensureQueryData({ queryKey: ["consents", childId], queryFn: () => http<Consents>("GET", `/children/${childId}/consents`) })).health;
    const keep = Object.entries(answers).filter(([q, v]) => v !== undefined && (QUESTION_IDS.has(q) || q in Q_BY_ID) && (health || !isHealthQuestion(q)));
    if (keep.length) {
      const body = Object.fromEntries(keep.map(([q, v]) => [q, typeof v === "string" ? v.slice(0, 1000) : v]));
      await http("PUT", `/children/${childId}/intake/${round}`, { answers: body });
    }
    void refetch(); // B169: saved; "Next" does not wait for everything else to be read again
    return true;
  },
  /** The P39 voice note goes straight to storage; the answer keeps only its key (POST .../intake/voice-link). */
  async saveVoiceNote(childId: string, blob: Blob) {
    const link = await http<{ storageKey: string; uploadUrl: string }>("POST", `/children/${childId}/intake/voice-link`, {});
    await putFile(link.uploadUrl, blob, "audio/webm");
    return link.storageKey;
  },
  /** A questionnaire document or photo goes straight to storage (POST .../intake/file-link); the answer keeps its key. */
  async uploadIntakeFile(childId: string, file: Blob) {
    const link = await http<{ storageKey: string; uploadUrl: string }>("POST", `/children/${childId}/intake/file-link`, {});
    await putFile(link.uploadUrl, file, "application/octet-stream");
    return link.storageKey;
  },
  /** GET /children/{id}/intake/{round}/voice — a 15-minute link to listen again, on any device of the family. */
  async voiceNoteUrl(childId: string, round: number, _key: string) {
    return (await http<{ url: string }>("GET", `/children/${childId}/intake/${round}/voice`)).url;
  },
  /** POST /children/{id}/intake/{round}/finish — the server closes the round and builds the plan. Pressing again after a
   *  lost answer gives the same plan (B169). */
  async finishIntake(childId: string, round: number, quick = false, skip = false): Promise<Roadmap> {
    if (skip) await http("POST", `/children/${childId}/intake/${round}/finish?skip=true`, {});
    else if (quick) await http("POST", `/children/${childId}/intake/${round}/finish?quick=true`, {});
    else await http("POST", `/children/${childId}/intake/${round}/finish`, {});
    const plan = await http<PlanOut>("GET", `/children/${childId}/plan`);
    // B169: what the server just said goes into the cache, so "Open the plan" has it at once and the parent does not
    // wait here for the rest to be read again.
    await queryClient.cancelQueries();
    queryClient.setQueryData(["plan", childId], plan);
    queryClient.setQueryData<ChildOut[]>(["children"], (kids) => kids?.map((c) => (c.id === childId ? { ...c, hasPlan: true } : c)));
    if (!quick)
      queryClient.setQueryData<RoundSummary[]>(["rounds", childId], (rs) => rs?.map((r) => (r.number === round ? { ...r, completedAt: r.completedAt ?? new Date().toISOString() } : r)));
    void refetch();
    return planFrom(childId, round, plan);
  },
  /** POST /children/{id}/intake — the 3-month repeat, filled in with last time's answers. */
  async startReintake(childId: string) {
    const r = await http<RoundOut>("POST", `/children/${childId}/intake`, {});
    // B169: the questions open on the new round even when the read below gets no answer.
    queryClient.setQueryData(["answers", childId, r.number], r);
    queryClient.setQueryData<RoundSummary[]>(["rounds", childId], (rs) =>
      rs && [...rs.filter((x) => x.number !== r.number), { number: r.number, questionnaire: r.questionnaire, completedAt: r.completedAt, startedAt: new Date().toISOString() }],
    );
    await refetch();
    return r.number;
  },

  // ------------------------------------------------------------ child mode (B126)
  // The new server has no child sign-in: a child plays on a signed-in parent's device, with the parent's session.
  // Tries, game time and the access settings go to the server; the theme world's coins, stars and stickers stay on
  // this device (lib/live/device.ts), as they are only for fun.
  async startChildMode(childId: string) {
    const kids = queryClient.getQueryData<ChildOut[]>(["children"]) ?? (await http<ChildOut[]>("GET", "/children"));
    if (!kids.some((c) => c.id === childId)) throw new ApiError("not_found"); // only a child of this family
    liveChild.set({ childId, grantedBy: "parent", exp: Date.now() + CHILD_TOKEN_MS });
    return true;
  },
  async exitChildMode() {
    const childId = liveChild.get()?.childId;
    liveChild.set(null);
    if (childId) await queryClient.invalidateQueries({ queryKey: ["progress", childId] });
    return true;
  },

  /** POST /children/{id}/game-sessions — a sitting of play. Once today's 20 minutes are played the server says
   *  daily_limit: the child still finishes the game that is open, on a session kept on this device only. */
  async startSession(input: InputProfile) {
    void input;
    const childId = liveChild.get()?.childId;
    if (!childId) throw new ApiError("unauthorized");
    try {
      const s = await http<GameSessionOut>("POST", `/children/${childId}/game-sessions`);
      updatePlay(childId, (p) => {
        p.session = { id: s.id, seconds: 0 };
        p.played = { date: s.day, seconds: GAME_LIMIT_MIN * 60 - s.secondsLeftToday };
      });
      return s.id;
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "quota_exceeded")) throw e;
      updatePlay(childId, (p) => {
        p.session = null;
        p.played = { date: localDate(), seconds: GAME_LIMIT_MIN * 60 };
      });
      return `local-${id()}`;
    }
  },
  /** The server keeps the tries (POST /children/{id}/tries), not the raw taps. */
  async postEvents(sessionId: string, events: Omit<InteractionEvent, "sessionId">[], batchId?: string, startedAt?: number) {
    void [sessionId, events, batchId, startedAt];
    return true;
  },
  /** The theme world's reward, kept on this device (the same rule as the demo). */
  async completeActivity(sessionId: string, levelId: string, activityId: string) {
    void sessionId;
    const childId = liveChild.get()?.childId;
    const level = LEVEL_BY_ID[levelId];
    if (!childId || !level?.activities.some((a) => a.id === activityId)) throw new ApiError("not_found");
    return rewardFor(childId, levelId, activityId);
  },
  async endSession(sessionId: string): Promise<AdaptationChange[]> {
    void sessionId;
    return [];
  },
  /** PATCH /children/{id}/game-sessions/{sid} — this sitting's game time so far, for the 20-minute daily limit. */
  async addPlayTime(childId: string, seconds: number) {
    if (liveChild.get()?.childId !== childId || seconds <= 0 || seconds > 60) throw new ApiError("not_found");
    const today = localDate();
    updatePlay(childId, (p) => {
      p.played = { date: today, seconds: (p.played.date === today ? p.played.seconds : 0) + seconds };
      if (p.session) p.session = { ...p.session, seconds: p.session.seconds + seconds };
    });
    const s = playOf(childId).session;
    if (s) {
      const out = await http<GameSessionOut>("PATCH", `/children/${childId}/game-sessions/${s.id}`, { secondsPlayed: s.seconds });
      updatePlay(childId, (p) => {
        p.played = { date: out.day, seconds: GAME_LIMIT_MIN * 60 - out.secondsLeftToday };
      });
    }
    return true;
  },
  /** POST /children/{id}/tries — a batch of tries (spec §7); one sent twice is stored once. They move the skill
   *  levels on the server, so the progress is read again. */
  async saveTries(childId: string, tries: TryRecord[]) {
    const body = tries
      .filter((t) => t.childId === childId)
      .map((t) => ({ ...t, childId: undefined, sessionId: t.sessionId.startsWith("local-") ? null : t.sessionId })); // JSON drops the undefined childId
    if (body.length) await http("POST", `/children/${childId}/tries`, body);
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["progress", childId] }), queryClient.invalidateQueries({ queryKey: ["skills", childId] })]);
    return true;
  },
  /** PUT /children/{id}/levels/{area}, or a therapist's /therapist/children/{id}/levels/{area} (B239): how hard the area's
   *  games are, 1 to 10; null goes back to what the child's answers say. The answer is the whole progress panel. */
  async setGameLevel(childId: string, area: Area, level: number | null, therapist = false) {
    const out = therapist
      ? await http<unknown>("PUT", `/therapist/children/${childId}/levels/${area}`, { level })
      : await http<unknown>("PUT", `/children/${childId}/levels/${area}`, { level });
    queryClient.setQueryData([therapist ? "therapist-progress" : "progress", childId], out);
    await queryClient.invalidateQueries({ queryKey: ["skills", childId] });
    return true;
  },
  /** PUT /children/{id}/access with what the play check found, then the check itself (POST and PATCH
   *  /children/{id}/play-check) to keep "an adult helped" (spec §7). */
  async saveAccessSettings(childId: string, s: AccessSettings, helpedByAdult: boolean) {
    if (s.minTargetMm < 12 || s.dwellMs < 500 || s.dwellMs > 3000) throw new ApiError("invalid_answer"); // spec ranges
    const { inputMode, minTargetMm, dwellMs, repeatLock, releaseOk } = s;
    await http("PUT", `/children/${childId}/access`, { inputMode, minTargetMm, dwellMs, repeatLock, releaseOk });
    const run = await http<{ id: string }>("POST", `/children/${childId}/play-check`);
    await http("PATCH", `/children/${childId}/play-check/${run.id}`, { helpedByAdult, status: "finished" });
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["access", childId] }), queryClient.invalidateQueries({ queryKey: ["children"] })]);
    return true;
  },

  // ------------------------------------------------------------ helpers (apps/api accounts/helpers.py)
  async inviteHelper(email: string) {
    const i = await http<{ id: string; email?: string | null; phone?: string | null; expiresAt: string }>("POST", "/family/helpers", { email: email.trim() });
    await refetch();
    return { id: i.id, familyId: "", email: i.email ?? undefined, phone: i.phone ?? undefined, at: i.expiresAt };
  },
  async removeHelper(userId: string) {
    await http("DELETE", `/family/helpers/${userId}`);
    await refetch();
    return true;
  },
  async cancelHelperInvite(inviteId: string) {
    await http("DELETE", `/family/helper-invites/${inviteId}`);
    await refetch();
    return true;
  },
  async acceptHelperInvite(inviteId: string) {
    await http("POST", `/me/helper-invites/${inviteId}/accept`, {});
    await refetch();
    return true;
  },

  // ------------------------------------------------------------ sharing (parent side, apps/api therapists/)
  /** POST /children/{id}/therapists — by email (B124), or a one-time link when no email is given (its code comes once). */
  async inviteCare(childId: string, contact: string) {
    const email = contact.trim();
    const l = await http<ShareOut>("POST", `/children/${childId}/therapists`, email ? { email } : {});
    await refetch();
    return shareFrom(childId, l);
  },
  async revokeCare(linkId: string) {
    const shares = queryClient.getQueriesData<ShareOut[]>({ queryKey: ["shares"] });
    const childId = shares.find(([, list]) => list?.some((l) => l.id === linkId))?.[0][1] as string | undefined;
    if (!childId) throw new ApiError("not_found");
    await http("DELETE", `/children/${childId}/therapists/${linkId}`);
    await refetch();
    return true;
  },

  // ------------------------------------------------------------ therapist (/therapist/*)
  /** An email invite is accepted by its id (the therapist's invite list), a link by its code. */
  async acceptInvite(code: string) {
    const c = code.trim();
    if (/^[0-9a-f-]{36}$/.test(c)) await http("POST", `/therapist/invites/${c}/accept`, {});
    else await http("POST", "/therapist/invites/accept", { code: c });
    await refetch();
    return true;
  },
  async saveTherapistProfile(name: string, profession: Profession, workplace: string) {
    await http("PUT", "/therapist/profile", { name: name.trim(), profession, workplace: workplace.trim() });
    await refetch();
    return true;
  },
  /** POST /admin/center-links (B113). */
  async createCenterLink(name: string, code: string) {
    await http("POST", "/admin/center-links", { name: name.trim(), code: code.trim() });
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    return true;
  },
  /** POST /admin/families/{id}/payments (B114). */
  async recordPayment(familyId: string, p: { amountUzs: number; method: string; paidUntil: string; note: string }) {
    await http("POST", `/admin/families/${familyId}/payments`, { ...p, method: p.method.trim(), note: p.note.trim() });
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    return true;
  },
  /** POST /feedback — the pilot's "Send feedback" box. */
  async sendFeedback(text: string, page: string) {
    await http("POST", "/feedback", { text: text.trim(), page });
    return true;
  },
  /** PUT /therapist/children/{id}/form — only the changed answers; an emptied one is sent as null (removed). */
  async saveTherapistForm(childId: string, answers: TherapistAnswers) {
    const body = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v ?? null]));
    const r = await http<FormOut>("PUT", `/therapist/children/${childId}/form`, { answers: body });
    await refetch();
    return { planRebuilt: !!r.planRebuilt };
  },
  async replyToClip(childId: string, clipId: string, text: string) {
    await http("POST", `/therapist/children/${childId}/clips/${clipId}/replies`, { text: text.trim() });
    await refetch();
    return true;
  },
  /** P40: straight to storage, then added as the child's movement clip (needs the movement-videos consent). */
  async addMovementClip(childId: string, file: Blob) {
    const link = await http<ClipUpload>("POST", `/children/${childId}/clips/upload-link`, {});
    await putFile(link.uploadUrl, file, "video/mp4");
    const clip = await http<ClipOut>("POST", `/children/${childId}/clips`, { kind: "movement", storageKey: link.storageKey });
    await refetch();
    return clip.id;
  },
  async addFeedbackClip(childId: string, exerciseId: string, file: Blob) {
    const link = await http<ClipUpload>("POST", `/children/${childId}/clips/upload-link`, {});
    await putFile(link.uploadUrl, file, "video/mp4");
    const clip = await http<ClipOut>("POST", `/children/${childId}/clips`, { kind: "feedback", storageKey: link.storageKey, exerciseId });
    await refetch();
    return clip.id;
  },
  async removeFeedbackClip(childId: string, clipId: string) {
    await http("DELETE", `/children/${childId}/clips/${clipId}`);
    await refetch();
    return true;
  },
  async deleteClip(childId: string, clipId: string) {
    await http("DELETE", `/children/${childId}/clips/${clipId}`);
    await refetch();
    return true;
  },
  async removeMovementClip(childId: string, clipId: string) {
    await http("DELETE", `/children/${childId}/clips/${clipId}`);
    await refetch();
    return true;
  },
  /** Every therapist read is audit-logged by the server itself (FR-THR-2). */
  async logChildRead() {
    return true;
  },
  async addNote(childId: string, text: string, visibleToParent: boolean) {
    await http("POST", `/therapist/children/${childId}/notes`, { text: text.trim(), visible_to_parent: visibleToParent });
    await refetch();
    return true;
  },
  async addGoal(childId: string, text: string) {
    await http("POST", `/therapist/children/${childId}/goals`, { text: text.trim() });
    await refetch();
    return true;
  },
  async toggleGoal(goalId: string) {
    const goals = queryClient.getQueriesData<{ goals: BGoal[] }>({ queryKey: ["therapist-child"] }).flatMap(([, d]) => d?.goals ?? []);
    const g = goals.find((x) => x.id === goalId);
    await http("PATCH", `/therapist/goals/${goalId}`, { done: !g?.done });
    await refetch();
    return true;
  },
  async recommend(childId: string, levelId: string, note: string) {
    await http("POST", `/therapist/children/${childId}/recommendations`, { level_slug: levelId, note: note.trim() });
    await refetch();
    return true;
  },

  // ------------------------------------------------------------ AI assistant (apps/api assistant/router.py, B33)
  /** POST /children/{id}/assistant/messages — a family member or a shared therapist, each in their own chat.
   *  Emergency words get the fixed 103 answer; 429 daily_limit on Free. */
  async askAssistant(childId: string, text: string, lang: Lang) {
    const r = await http<AssistantAnswer>("POST", `/children/${childId}/assistant/messages`, { text, lang });
    await queryClient.invalidateQueries({ queryKey: ["chat", childId] });
    return r.answer;
  },
  async clearAssistant(childId: string) {
    await http("DELETE", `/children/${childId}/assistant/messages`);
    await queryClient.invalidateQueries({ queryKey: ["chat", childId] });
    return true;
  },
  /** DELETE /children/{id}/chats/{user_id} — the owner deletes one adult's chat ("Everything we store"). */
  async deleteChat(childId: string, userId: string) {
    await http("DELETE", `/children/${childId}/chats/${userId}`);
    await refetch(); // the chat list and, when it was their own, the chat
    return true;
  },

  // ------------------------------------------------------------ Free and Pro (apps/api billing/router.py)
  /** POST /family/trial — the owner tries Pro for 14 days, once per family (a new family gets them by itself). */
  async startTrial() {
    const plan = await http<PlanStatus>("POST", "/family/trial", {});
    await queryClient.invalidateQueries({ queryKey: ["family-plan"] });
    return planStatusFrom(plan);
  },
  /** POST /family/pay — simulated until after the pilot; one payment id per tap, so a retry counts once. */
  async payPro(months: number) {
    const plan = await http<PlanStatus>("POST", "/family/pay", { paymentId: crypto.randomUUID(), months });
    await queryClient.invalidateQueries({ queryKey: ["family-plan"] });
    return planStatusFrom(plan);
  },

  // ------------------------------------------------------------ Find help and booking (apps/api places/)
  /** POST /places/{id}/reports — our team checks the place; a second report changes nothing. */
  async reportPlace(placeId: string, reason: ReportReason, note?: string) {
    await http("POST", `/places/${placeId}/reports`, { reason, note: note?.trim() || null });
    await queryClient.invalidateQueries({ queryKey: ["places"] });
    return true;
  },
  /** POST /children/{id}/bookings — 409 slot_taken when another family was faster. */
  async book(childId: string, slotId: string, mode: BookingMode) {
    const b = await http<BookingOut>("POST", `/children/${childId}/bookings`, { slotId, mode });
    await refetchBookings(childId);
    const me = queryClient.getQueryData<{ id: string }>(["me"]);
    return bookingFrom(childId, me?.id ?? "", b).booking;
  },
  async cancelBooking(childId: string, bookingId: string) {
    await http("POST", `/children/${childId}/bookings/${bookingId}/cancel`, {});
    await refetchBookings(childId);
    return true;
  },

  // ------------------------------------------------------------ Home Kit (apps/api kits/)
  /** POST /family/kit-orders — owner only; 422 allergy_needed, address_needed, unknown_place, invalid_phone. */
  async orderKit(input: KitOrderInput) {
    const o = await http<KitOrderOut>("POST", "/family/kit-orders", {
      ...input, productSlug: KIT.slug, address: input.address?.trim() || null, pickupPlaceId: input.pickupPlaceId ?? null, allergy: input.allergy ?? null,
      allergyWhich: input.allergyWhich?.trim() || null,
    });
    await queryClient.invalidateQueries({ queryKey: ["kit-orders"] });
    return kitOrderFrom("", o);
  },
  async cancelKitOrder(orderId: string) {
    await http("POST", `/family/kit-orders/${orderId}/cancel`, {});
    await queryClient.invalidateQueries({ queryKey: ["kit-orders"] });
    return true;
  },
  /** PATCH /admin/kit-orders/{id} — 409 invalid_status_change, allergy_not_checked. */
  async moveKitOrder(orderId: string, status: KitStatus, allergyChecked = false) {
    await http("PATCH", `/admin/kit-orders/${orderId}`, { status, allergyChecked });
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    return true;
  },

  // ------------------------------------------------------------ the clinic (apps/api places/clinic.py)
  async addSlot(placeId: string, input: Omit<Slot, "id" | "placeId">) {
    const s = await http<ClinicSlot>("POST", `/clinic/places/${placeId}/slots`, { ...input, specialist: input.specialist || null });
    await queryClient.invalidateQueries({ queryKey: ["clinic-slots", placeId] });
    return slotFrom(placeId, s);
  },
  /** DELETE /clinic/places/{id}/slots/{id} — 409 slot_booked: cancel the booking first, so the family is told. */
  async removeSlot(placeId: string, slotId: string) {
    await http("DELETE", `/clinic/places/${placeId}/slots/${slotId}`);
    await queryClient.invalidateQueries({ queryKey: ["clinic-slots", placeId] });
    return true;
  },
  /** POST /clinic/bookings/{id}/confirm — an online session needs its link (422 online_link_needed). */
  async confirmBooking(bookingId: string, onlineLink?: string) {
    await http("POST", `/clinic/bookings/${bookingId}/confirm`, { onlineLink: onlineLink?.trim() || null });
    await queryClient.invalidateQueries({ queryKey: ["clinic-bookings"] });
    return true;
  },
  async clinicCancelBooking(bookingId: string) {
    await http("POST", `/clinic/bookings/${bookingId}/cancel`, {});
    await queryClient.invalidateQueries({ queryKey: ["clinic-bookings"] });
    return true;
  },

  // ------------------------------------------------------------ admin console (re-auth prompt + audit on the server)
  async setUserStatus(userId: string, status: UserStatus) {
    await http("PATCH", `/admin/users/${userId}`, { status: status === "disabled" ? "disabled" : "active" });
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    return true;
  },
  /** DELETE /admin/users/{id} (B161): the account for good (a parent with the family they own and its children). */
  async deleteUser(userId: string) {
    await http("DELETE", `/admin/users/${userId}`);
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    return true;
  },
  async setFlag(key: string, enabled: boolean) {
    await http("PUT", "/admin/feature-flags", { key, enabled });
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    await queryClient.invalidateQueries({ queryKey: ["flags"] });
    return true;
  },
  async grantComp(userId: string, days: number) {
    await http("POST", `/admin/users/${userId}/pro`, { days }); // the family this parent owns
    await queryClient.invalidateQueries({ queryKey: ["admin"] });
    return true;
  },

  // ------------------------------------------------------------ notifications (the bell)
  /** The new server has no notifications yet (B126 note): the bell stays empty and there is nothing to mark. */
  async markRead(notificationId?: string) {
    void notificationId;
    return true;
  },

  // ------------------------------------------------------------ cloud shop (coins only from playing, on this device)
  async redeem(itemId: string) {
    const childId = liveChild.get()?.childId;
    const item = SHOP_BY_ID[itemId];
    if (!childId || !item) throw new ApiError("not_found");
    const p = playOf(childId);
    if (p.owned.includes(itemId)) return true;
    if (p.coins < item.price) throw new ApiError("insufficient_coins");
    updatePlay(childId, (x) => {
      x.coins -= item.price;
      x.owned.push(itemId);
    });
    return true;
  },
  async equip(slot: "hat" | "color" | "bg", itemId: string | null) {
    const childId = liveChild.get()?.childId;
    if (!childId) throw new ApiError("not_found");
    if (itemId && !playOf(childId).owned.includes(itemId)) throw new ApiError("not_owned");
    updatePlay(childId, (p) => {
      p.equipped = { ...p.equipped, [slot]: itemId ?? undefined };
    });
    return true;
  },

  // ------------------------------------------------------------ AAC "My Voice"
  /** The new server keeps the cards, not each spoken sentence (B126 note): nothing to send. */
  async aacLog(cardIds: string[], sentence: string, lang: Lang) {
    void [cardIds, sentence, lang];
    return true;
  },
  /** The plain words: sentence help from the AI is not on the new server. */
  async aacCompose(labels: string[], lang: Lang) {
    void lang;
    return { sentence: labels.join(" "), ai: false };
  },
  /** POST /children/{id}/voice-cards — the files go straight to storage first; the card then shows on every
   *  device of the family (A6.8). */
  async aacAddCard(childId: string, card: Pick<AacCustomCard, "category" | "emoji" | "label">, media: { photo?: Blob | null; voice?: Blob | null } = {}) {
    const put = async (kind: "photo" | "audio", file: Blob) => {
      const link = await http<{ storageKey: string; uploadUrl: string }>("POST", `/children/${childId}/voice-cards/upload-link`, { kind });
      await putFile(link.uploadUrl, file, "application/octet-stream");
      return link.storageKey;
    };
    const photoKey = media.photo ? await put("photo", media.photo) : undefined;
    const audioKey = media.voice ? await put("audio", media.voice) : undefined;
    await http("POST", `/children/${childId}/voice-cards`, { category: card.category, label: card.label.trim(), emoji: card.emoji, photoKey, audioKey });
    await queryClient.invalidateQueries({ queryKey: ["cards", childId] });
    return true;
  },
  /** DELETE /children/{id}/voice-cards/{cardId} — its files too. */
  async aacDeleteCard(cardId: string) {
    const owner = queryClient.getQueriesData<CardOut[]>({ queryKey: ["cards"] }).find(([, cards]) => cards?.some((c) => c.id === cardId));
    if (!owner) throw new ApiError("not_found");
    const childId = owner[0][1] as string;
    await http("DELETE", `/children/${childId}/voice-cards/${cardId}`);
    await queryClient.invalidateQueries({ queryKey: ["cards", childId] });
    return true;
  },
};
