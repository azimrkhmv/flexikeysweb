"use client";

import { useRouter } from "next/navigation";
import { Component, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { ArrowLeft, House, Maximize, Pause } from "lucide-react";
import { STEPS, useAntics } from "@/components/antics";
import { CloudyOnIsle, useChildIslands } from "@/components/islandsLook";
import { Mascot } from "@/components/Mascot";
import { LEVELS, LEVEL_BY_ID } from "@/content/levels";
import { SHOP_BY_ID } from "@/content/shop";
import { ENGINES, type EngineProps } from "@/features/activities/registry";
import { api, sel, useDb, type DB } from "@/lib/api";
import { sfx, speak, unlockAudio } from "@/lib/audio";
import { useT, type Lang } from "@/lib/i18n";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { usePlayLook } from "@/lib/appearance";
import { createOutbox, retryable, type OutboxItem } from "@/lib/outbox";
import { createTryLog, type TryRecord } from "@/lib/tries";
import { GAME_LIMIT_MIN } from "@/lib/roadmap";
import type { AdaptiveProfile, Child, InputProfile, InteractionEvent } from "@/lib/types";
import { WarmUp } from "@/features/activities/warmup";
import { PlayMotion } from "@/features/activities/anim";
import { SkillPlay } from "@/features/activities/skill";
import { SKILL_GAME_BY_ID, type SkillGame } from "@/content/skillGames";
import { daySeed } from "@/lib/games/rng";
import { aimOf, levelFor, liftedTop, needsMet, PLAY_P } from "@/lib/skill";
import { PLANNED_KEY, runQuery, TEST_IS_THE_DAY, testAreas, type DayRun, type TEST_GAMES } from "@/lib/dayRun";
import { localDate } from "@/lib/api/schema";
import { gameTierOpen, SkillGames } from "./SkillGames";
import { Trees } from "./Trees";
import { Aac } from "./Aac";
import { MyColoursButton, MyColoursSheet } from "./MyColours";
import { Shop } from "./Shop";
import { StartTest } from "./StartTest";
import { TodayPath } from "./TodayPath";
import { SCAN_DEFAULT, Target, useScanning, type SelectInfo } from "./Target";
import { LevelView, WorldMap } from "./WorldMap";
import { PlayContext, type PlayCtx, type PlayEvent } from "./context";

/** How long "That's it for today!" stays before the home page opens by itself. */
const DAY_OVER_MS = 15_000;

type View =
  | { v: "start" }
  | { v: "bye" }
  | { v: "map" }
  | { v: "aac" }
  | { v: "shop" }
  | { v: "warmup" }
  | { v: "level"; levelId: string }
  | { v: "activity"; levelId: string; activityId: string }
  | { v: "skills" }
  | { v: "trees" }
  | { v: "skill"; gameId: string; tier: number; step: number; run: number }
  | { v: "test"; areas: typeof TEST_GAMES }
  | { v: "testDone" }
  | { v: "skillDone"; gameId: string; tier: number; run: number }
  | { v: "celebrate"; levelId: string; activityId: string; coins: number; stars: number; levelDone: boolean };

const DEFAULT_BG = "var(--dawn)"; // globals.css: the scheme's sky
const FLUSH_EVERY = 10;
const FLUSH_MS = 5000;

const send = (i: OutboxItem) =>
  i.kind === "events"
    ? api.postEvents(i.sessionId, i.events, i.id, i.startedAt)
    : i.kind === "tries"
      ? api.saveTries(i.childId, i.tries)
      : i.kind === "complete"
        ? api.completeActivity(i.sessionId, i.levelId, i.activityId)
        : api.endSession(i.sessionId);
/** One queue per page: telemetry, completions and session ends are sent in order and retried until delivered. */
const outbox = typeof window === "undefined" ? null : createOutbox(send);

const inputOf = (p: SelectInfo["pointerType"]): InputProfile => (p === "mouse" ? "pointer" : p === "keyboard" || p === "switch" ? "keyboard" : "touch");
const pick = (prefix: string, n: number) => `${prefix}.${1 + Math.floor(Math.random() * n)}`;

/** First incomplete activity of the first open level — so Start leads straight into a game (FR-PLAY-1). */
function nextUp(db: DB, childId: string) {
  for (let i = 0; i < LEVELS.length; i++) {
    if (sel.levelState(db, childId, i) !== "open") continue;
    const l = LEVELS[i];
    const done = sel.levelProgress(db, childId, l.id).completed;
    return { levelId: l.id, activityId: (l.activities.find((a) => !done.includes(a.id)) ?? l.activities[0]).id };
  }
  return null;
}

/** B128: where a theme-world game of the plan is played: an open level first. */
function plannedActivityOf(db: DB, childId: string, kind: string) {
  const has = LEVELS.map((l, i) => ({ l, i, a: l.activities.find((x) => x.kind === kind) })).filter((x) => x.a);
  const pick = has.find((x) => sel.levelState(db, childId, x.i) === "open") ?? has[0];
  return pick ? { levelId: pick.l.id, activityId: pick.a!.id } : null;
}

function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

/** Child errors never show text: mascot + one way back. Remounted per view via `key`. */
class ChildBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(e: unknown) {
    console.error("[child-mode]", e);
  }
  render() {
    return this.state.broken ? this.props.fallback : this.props.children;
  }
}

/** Cloudy in the corner of the pages without a game (in a game he stands on its meadow, kit.tsx). */
function Companion({ dozing, calm, hat, tint }: { dozing: boolean; calm: boolean; hat?: string; tint?: string }) {
  const trick = useAntics(!dozing && !calm);
  const { act, face } = dozing ? STEPS.sleep : trick;
  return (
    <div className="pointer-events-none fixed bottom-24 left-2 z-10 hidden sm:block low:hidden" aria-hidden>
      <Mascot act={act} face={face} size={120} hat={hat} tint={tint} />
    </div>
  );
}

/** B128: sessionStorage key holding the day page's planned game (the /play query) until child mode closes. */
export { PLANNED_KEY };

/** B128: a game of a plan day, opened from the day page with "Play". `count`: the day has come, so the tick counts. */
export interface PlannedGame {
  kind: string;
  day: number;
  index: number;
  date: string;
  count: boolean;
}

/** `run` (B233): the whole day from "Start the day": the games one after another, then "That's it for today". */
export function ChildMode({ child, planned: one, run: whole }: { child: Child; planned?: PlannedGame; run?: DayRun }) {
  const db = useDb();
  const router = useRouter();
  const lang: Lang = child.uiLang;
  const t = useT(lang);
  const [view, setView] = useState<View>({ v: "start" });
  const [run] = useState(whole); // as it was when child mode opened; what is stored for a reload gets shorter
  const day = run; // where `run` is taken: a skill game's own replay count
  const [runAt, setRunAt] = useState(0);
  const at = run?.games[runAt];
  const planned: PlannedGame | undefined = run ? at && { ...at, day: run.day, date: run.date, count: true } : one;
  const [dozing, setDozing] = useState(false);
  const [overlay, setOverlay] = useState<null | "menu" | "leave" | "break" | "aac" | "look">(null);
  // The child's own colours and style on the play pages (B110); the parent's come back when child mode closes.
  usePlayLook(child.id);
  const [breakDue, setBreakDue] = useState(false);
  const [input, setInput] = useState<InputProfile>("touch");
  const online = useOnline();
  const islands = useChildIslands(child); // then Cloudy stands on the map himself
  const shellRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const session = useRef<{ id: string; start: number; wall: number } | null>(null);
  /** True between Start and "finish for today" — a session should exist while this is set. */
  const playing = useRef(false);
  const inputRef = useRef<InputProfile>("touch");
  const startTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const buffer = useRef<Omit<InteractionEvent, "sessionId">[]>([]);
  // The spec's try records, built from the same events (B14); sent with them, kept offline the same way.
  const tries = useRef<TryRecord[]>([]);
  const tryLog = useRef<{ sessionId: string; add: ReturnType<typeof createTryLog> } | null>(null);
  const lastAccept = useRef<number | null>(null);
  const dozeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const breakStart = useRef(0);
  const viewRef = useRef<View["v"]>("start");
  const here = useRef<{ levelId?: string; activityId?: string }>({});

  const levelId = "levelId" in view ? view.levelId : undefined;
  const activityId = view.v === "activity" ? view.activityId : undefined;
  useEffect(() => {
    here.current = { levelId, activityId };
  }, [levelId, activityId]);
  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  // Profile re-parsed only when its values change, so engines don't re-run effects on every DB write.
  const profileKey = JSON.stringify(sel.profile(db, child.id, input));
  const profile = useMemo(() => JSON.parse(profileKey) as AdaptiveProfile, [profileKey]);

  // ---------- telemetry (batched: every 10 events, every 5 s, and when the page hides)
  // Nothing is dropped on a bad connection: batches go through the outbox and are retried when it returns.
  const flush = useCallback(() => {
    const s = session.current;
    if (tries.current.length) void outbox?.add({ kind: "tries", childId: child.id, tries: tries.current.splice(0) });
    if (!s || !buffer.current.length) return;
    void outbox?.add({ kind: "events", sessionId: s.id, startedAt: s.wall, events: buffer.current.splice(0) });
  }, [child.id]);

  const endSession = useCallback(() => {
    flush();
    const s = session.current;
    session.current = null;
    if (s) void outbox?.add({ kind: "end", sessionId: s.id });
  }, [flush]);

  /** `pagehide` ends the session, but a page restored from the back/forward cache keeps playing — start a new one. */
  const ensureSession = useCallback(async () => {
    if (!session.current && playing.current) {
      const id = await api.startSession(inputRef.current).catch(() => null);
      if (id && !session.current) session.current = { id, start: performance.now(), wall: Date.now() };
    }
    return session.current;
  }, []);

  const emit = useCallback(
    ({ practice, ...e }: PlayEvent) => {
      const s = session.current;
      if (!s) return;
      const event = { ...here.current, ...e, t: Math.round(performance.now() - s.start) };
      buffer.current.push(event);
      if (tryLog.current?.sessionId !== s.id)
        tryLog.current = { sessionId: s.id, add: createTryLog({ childId: child.id, sessionId: s.id, startedAt: s.wall, access: child.access }) };
      const record = tryLog.current.add(event);
      if (record && !practice) tries.current.push(record);
      if (buffer.current.length >= FLUSH_EVERY) flush();
    },
    [flush, child.id, child.access],
  );

  useEffect(() => {
    const tick = setInterval(() => {
      flush();
      void outbox?.drain();
      // Game time counts towards the 20-minute daily limit; kept by the server, so reopening doesn't reset it.
      if (["activity", "skill", "test"].includes(viewRef.current) && document.visibilityState === "visible") void api.addPlayTime(child.id, FLUSH_MS / 1000).catch(() => {});
    }, FLUSH_MS);
    const breakCheck = setInterval(() => {
      if (session.current && Date.now() - breakStart.current >= profile.breakAfterMin * 60_000) setBreakDue(true);
    }, 20_000);
    return () => {
      clearInterval(tick);
      clearInterval(breakCheck);
    };
  }, [flush, profile.breakAfterMin, child.id]);

  useEffect(() => {
    const onVis = () => document.visibilityState === "hidden" && flush();
    const onOnline = () => void outbox?.drain();
    void outbox?.drain(); // whatever an earlier visit couldn't send
    const onShow = (e: PageTransitionEvent) => e.persisted && void ensureSession();
    const onPtr = (e: PointerEvent) => setInput(inputOf(e.pointerType as SelectInfo["pointerType"]));
    const onKey = (e: KeyboardEvent) => (e.key.length === 1 || e.key === "Enter") && setInput("keyboard");
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", endSession);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("online", onOnline);
    window.addEventListener("pointerdown", onPtr, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", endSession);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pointerdown", onPtr, true);
      window.removeEventListener("keydown", onKey, true);
      clearTimeout(startTimer.current);
      clearTimeout(dozeTimer.current);
      endSession();
    };
  }, [flush, endSession, ensureSession]);

  // ---------- mascot + voice
  /** A level or game that still sleeps was pressed: the Cloudy in the corner dozes for a moment. */
  const doze = () => {
    setDozing(true);
    clearTimeout(dozeTimer.current);
    dozeTimer.current = setTimeout(() => setDozing(false), 2600);
  };
  const say = useCallback((text: string, l: Lang = lang, queue = false) => speak(text, l, queue), [lang]);
  const react = useCallback(
    (kind: "success" | "try") => {
      if (kind === "success") {
        sfx("success");
        speak(t(pick("play.praise", 6)), lang);
      } else {
        sfx("soft");
        speak(t(pick("play.try", 4)), lang);
      }
    },
    [lang, t],
  );
  const hat = SHOP_BY_ID[child.equipped.hat ?? ""]?.emoji;
  const tint = SHOP_BY_ID[child.equipped.color ?? ""]?.value;

  const ctx: PlayCtx = useMemo(
    () => ({ childName: child.name, profile, access: child.access, support: child.support, learnLang: child.learningLang, uiLang: lang, levelId, activityId, him: { hat, tint }, emit, react, say, lastAccept }),
    [child.name, profile, child.access, child.support, child.learningLang, lang, levelId, activityId, hat, tint, emit, react, say],
  );

  // ---------- navigation
  const warmFirst = child.access !== "touch" || (child.support?.macs ?? 0) >= 4 || (child.support?.vfcs ?? 0) >= 4;
  const afterWarmUp = (): View => {
    const next = nextUp(db, child.id);
    return next ? { v: "activity", ...next } : { v: "map" };
  };
  // B128: a planned game starts straight away (see playPlanned).
  const skillGameOf = (p?: { kind: string }): SkillGame | undefined => (p ? SKILL_GAME_BY_ID[`${p.kind}-skill`] : undefined);
  const plannedGame = skillGameOf(planned);
  // A theme-world kind without a skill game: its first activity in the first open level that has one (or the first
  // level that has one: the plan chose it for this child).
  const activityOf = (p?: { kind: string }) => (p && !skillGameOf(p) ? plannedActivityOf(db, child.id, p.kind) : null);
  const plannedActivity = activityOf(planned);
  const backToDay = planned ? `/parent/plan/${child.id}/${planned.date}` : null;

  const [starting, setStarting] = useState(false);
  // ---------- the day's run (B233)
  function firstGame() {
    if (!run) return playPlanned() ? undefined : setView(afterWarmUp());
    const areas = run.games.length ? testAreas(sel.skills(db, child.id)) : [];
    if (areas.length) setView({ v: "test", areas });
    else playFrom(0);
  }
  /** The run's next game that can be played, from place `i` on; none left: "That's it for today". */
  function playFrom(i: number) {
    for (let k = i; run && k < run.games.length; k++) {
      const game = skillGameOf(run.games[k]);
      const sleeps = game?.area === "speed" && !sel.speedOpen(db, child.id);
      if (sleeps || (!game && !activityOf(run.games[k]))) continue;
      setRunAt(k);
      playPlanned(run.games[k]);
      return;
    }
    endRun();
  }
  /** Keeps the games from place `i` on for a reload. */
  const keepRun = (i: number) => run && sessionStorage.setItem(PLANNED_KEY, runQuery({ ...run, games: run.games.slice(i) }));
  function endRun() {
    keepRun(run?.games.length ?? 0);
    playing.current = false;
    endSession();
    speak(t("play.bye"), lang); // recorded in Uzbek (B171)
    setView({ v: "bye" });
  }
  async function finishTest(tested: number) {
    flush();
    sfx("chime");
    if (run && tested >= TEST_IS_THE_DAY) {
      for (const g of run.games) await api.markGameDone(child.id, run.day, g.index).catch(() => {});
      return endRun();
    }
    speak(t("play.celebrate"), lang);
    setView({ v: "testDone" });
  }

  // Every way into a level (map, tasks) goes through the same gate — assignments never skip it (FR-CUR-4).
  const openLevel = (id: string) => {
    if (sel.lockReason(db, child.id, id)) {
      doze();
      speak(t("play.map.sleeping"), lang);
      return;
    }
    speak(LEVEL_BY_ID[id].title[lang], lang);
    setView({ v: "level", levelId: id });
  };

  // A skill game (games spec §9): the step of that tier where the child succeeds about 75% of the time.
  const playSkill = (game: SkillGame, tier: number, open: boolean, run = 0) => {
    // Speed closed (games spec §7.1): its games sleep like a closed tier, whatever led here.
    if (!open || (game.area === "speed" && !sel.speedOpen(db, child.id))) {
      doze();
      speak(t("play.skills.sleeping"), lang);
      return;
    }
    const theta = aimOf(sel.skills(db, child.id)[game.area]);
    const tops = sel.tiers(db, child.id);
    const steps = game.steps.filter((s) => s.tier === tier && needsMet(s.needs, tops)).map((s) => ({ activityId: game.id, kind: game.kind, level: 0, area: game.area, tier: s.tier, step: s.step }));
    speak(t(`skill.game.${game.kind}`), lang);
    setView({ v: "skill", gameId: game.id, tier, step: levelFor(theta, PLAY_P, steps).step, run });
  };
  // B128: the planned game, at the step of all open tiers where the child succeeds about 75% of the time (B233; it was
  // always in the highest open tier, too hard for a child who had just opened one). Seed if none is open yet: the plan
  // chose this game for the child. A level that an adult picked opens its tier here (B239). Speed still sleeps while it is closed (playSkill checks). False: no planned game.
  function playPlanned(p: { kind: string } | undefined = planned) {
    const activity = activityOf(p);
    if (activity) {
      setView({ v: "activity", ...activity });
      return true;
    }
    const game = skillGameOf(p);
    if (!game) return false;
    const skill = sel.skills(db, child.id)[game.area];
    const tiers = sel.tiers(db, child.id);
    const tops = { ...tiers, [game.area]: liftedTop(tiers[game.area], skill.aim) };
    const pro = sel.isPro(db, child.id);
    const open = game.steps.filter((s) => gameTierOpen(game, tops, s.tier, pro) && needsMet(s.needs, tops));
    const steps = open.map((s) => ({ activityId: game.id, kind: game.kind, level: 0, area: game.area, tier: s.tier, step: s.step }));
    playSkill(game, steps.length ? levelFor(aimOf(skill), PLAY_P, steps).tier : 1, true);
    return true;
  }

  const begin = async (info: SelectInfo) => {
    if (starting) return;
    setStarting(true);
    unlockAudio(); // first gesture unlocks audio on every browser (FR-PLAY-4)
    const inp = inputOf(info.pointerType);
    setInput(inp);
    inputRef.current = inp;
    speak(t("play.hello", { name: child.name }), lang);
    playing.current = true;
    await ensureSession();
    breakStart.current = Date.now();
    setBreakDue(false);
    // Let the greeting finish, then go straight into the next game — after a warm-up for children who use
    // switches, hover/eye-gaze, or have severe hand or vision difficulties.
    startTimer.current = setTimeout(() => {
      setStarting(false);
      if (warmFirst) setView({ v: "warmup" });
      else firstGame();
    }, 1600);
  };
  // B233: the parent has just pressed "Play" on the day page, so sound is allowed and the greeting goes by itself.
  // After a reload nobody has pressed anything yet: then the child's own Start button waits.
  const greet = useRef(begin);
  useEffect(() => {
    greet.current = begin;
  });
  useEffect(() => {
    if (!run || !navigator.userActivation?.hasBeenActive) return;
    const go = setTimeout(() => void greet.current({ pointerType: "touch" }), 400);
    return () => clearTimeout(go);
  }, [run]);
  const finishSkill = (gameId: string, tier: number, run: number) => {
    flush();
    // B128: the planned game played to its end ticks its item on the day page (only once its day has come).
    if (planned?.count && plannedGame?.id === gameId) void api.markGameDone(child.id, planned.day, planned.index).catch(() => {});
    sfx("chime");
    if (day) {
      if (runAt + 1 >= day.games.length) return endRun();
      keepRun(runAt + 1);
    }
    speak(t("play.celebrate"), lang);
    setView({ v: "skillDone", gameId, tier, run });
  };

  const finishActivity = async (lvl: string, act: string) => {
    flush();
    if (planned?.count && plannedActivity?.activityId === act) void api.markGameDone(child.id, planned.day, planned.index).catch(() => {});
    if (run) keepRun(runAt + 1);
    sfx("chime");
    const s = await ensureSession();
    // Sent straight away for the reward; queued (and celebrated without coins for now) when the connection is
    // down or older items are still waiting, so the completion is never lost and stays in order.
    let r: Awaited<ReturnType<typeof api.completeActivity>> | null = null;
    await outbox?.drain();
    if (s && outbox?.size) void outbox.add({ kind: "complete", sessionId: s.id, levelId: lvl, activityId: act });
    else if (s)
      r = await api.completeActivity(s.id, lvl, act).catch((e) => {
        if (retryable(e)) void outbox?.add({ kind: "complete", sessionId: s.id, levelId: lvl, activityId: act });
        return null;
      });
    const reward = r ?? { coins: 0, stars: 0, levelDone: false };
    setView({ v: "celebrate", levelId: lvl, activityId: act, coins: reward.coins, stars: reward.stars, levelDone: reward.levelDone });
    speak(t(reward.levelDone ? "play.levelDone" : "play.celebrate"), lang);
  };

  const goNext = (lvl: string, act: string) => {
    const level = LEVEL_BY_ID[lvl];
    const i = level.activities.findIndex((a) => a.id === act);
    if (i + 1 < level.activities.length) return setView({ v: "activity", levelId: lvl, activityId: level.activities[i + 1].id });
    const nextLevel = LEVELS[level.n];
    if (nextLevel && ["open", "done"].includes(sel.levelState(db, child.id, level.n))) return setView({ v: "level", levelId: nextLevel.id });
    setView({ v: "map" });
  };

  const back = () => {
    if (view.v === "activity") setView({ v: "level", levelId: view.levelId });
    else if (view.v === "skill" || view.v === "skillDone") setView({ v: "skills" });
    else setView({ v: "map" });
  };

  const finishForToday = () => {
    if (run) {
      setOverlay(null);
      return endRun();
    }
    playing.current = false;
    endSession();
    setOverlay(null);
    setBreakDue(false);
    speak(t("play.bye"), lang);
    setView({ v: "bye" });
  };

  // Out of child mode (B237): Home on every screen asks once, "Keep playing" or "Go home", and nothing is locked.
  const exit = async (to = run ? "/parent" : (backToDay ?? "/parent")) => {
    playing.current = false;
    endSession();
    sessionStorage.removeItem(PLANNED_KEY);
    await api.exitChildMode();
    router.replace(to); // B128: back to the day page the game was opened from
  };
  const leave = () => (["start", "bye"].includes(view.v) ? void exit("/parent") : setOverlay("leave"));

  // B235: the day is over, so nothing is left to guard: one press goes home, and without a press it goes by itself.
  const goHome = useEffectEvent(exit);
  const dayOver = !!run && view.v === "bye" && !overlay;
  useEffect(() => {
    if (!dayOver) return;
    const timer = setTimeout(() => void goHome(), DAY_OVER_MS);
    return () => clearTimeout(timer);
  }, [dayOver]);

  useEffect(() => {
    viewRef.current = view.v;
  }, [view.v]);
  // The day's 20 minutes are played: the games sleep until tomorrow. A game already open is never cut short, and
  // My Voice stays (a communication aid).
  const restDay = sel.playedToday(db, child.id) >= GAME_LIMIT_MIN * 60 && !["activity", "skill", "test", "aac", "bye"].includes(view.v) && overlay !== "aac";
  // My Voice is a communication aid: no break or offline screen ever covers it.
  const showBreak = !restDay && (overlay === "break" || (breakDue && !overlay && !["activity", "skill", "test", "warmup", "start", "bye", "aac"].includes(view.v)));
  const offlineBlock = !online && view.v !== "aac" && overlay !== "aac";
  // Switch scanning covers the whole shell (nav included), or only the open overlay.
  const scan = child.support?.scan ?? SCAN_DEFAULT;
  useScanning(child.access === "scan", overlay === "menu" || overlay === "leave" || overlay === "aac" || overlay === "look" || showBreak || restDay || offlineBlock ? overlayRef : shellRef, {
    stepMs: scan.stepMs,
    mode: scan.mode,
    speak: scan.speak,
    lang,
  });
  // Calm screen: no moving or glowing effects anywhere in child mode (hints keep their static ring).
  // Vision mode implies it, and outlines every target in the child's preferred colour.
  const cvi = child.support?.cvi?.color;
  const calm = !!child.support?.calm || !!cvi;
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("fk-calm", calm);
    if (cvi) root.dataset.cvi = cvi;
    return () => {
      root.classList.remove("fk-calm");
      delete root.dataset.cvi;
    };
  }, [calm, cvi]);
  // Escape = "Continue" on the pause menu, "Go home?", My Voice and the break screen (never exits child mode). My colours closes
  // only with its Done button (B118: a child sheet is never closed by accident).
  useFocusTrap(overlayRef, overlay === "menu" || overlay === "leave" || overlay === "aac" || overlay === "look" ? overlay : showBreak ? "break" : null, () => {
    if (overlay === "look") return;
    if (showBreak) {
      breakStart.current = Date.now();
      setBreakDue(false);
    }
    setOverlay(null);
  });
  useEffect(() => {
    if (showBreak) speak(`${t("play.break.title")}. ${t("play.break.body")}`, lang);
  }, [showBreak, t, lang]);
  useEffect(() => {
    if (!online) speak(t("play.offline"), lang);
  }, [online, t, lang]);

  const fullscreen = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
  const withNav = ["map", "skills", "trees", "aac", "shop", "level"].includes(view.v);
  const bigBtn = "rounded-full px-8 text-xl font-extrabold shadow-soft";

  /** B238: today's games as a path, with Cloudy on his way to game `i`. Vision mode: he alone, as before. */
  const today = (i: number, hello?: boolean) =>
    run && !cvi ? <TodayPath key={i} run={run} at={i} hello={hello} hat={hat} tint={tint} /> : <CloudyOnIsle child={child} mood={hello ? "wave" : "celebrate"} hat={hat} tint={tint} />;
  /** A picture and what belongs to it: one under the other, or side by side on a low, wide screen. */
  const beside = "flex flex-1 flex-col items-center justify-center gap-5 text-center short:flex-row short:gap-12";
  const words = "flex flex-col items-center gap-5";
  /** The same on a panel over the whole screen (a break, a day of rest, no internet): side by side only on a phone held sideways. */
  const panel = "flex flex-col items-center gap-5 text-center low:flex-row low:gap-10";
  /** B233: between two games of the day there is one button: the next game. */
  const nextInRun = (i: number) => (
    <Target label={t("play.next")} onSelect={() => playFrom(i)} className={`${bigBtn} min-h-24 min-w-56 bg-btn text-3xl text-btn-text`}>
      {t("play.next")} ▶
    </Target>
  );
  let body: ReactNode;
  switch (view.v) {
    case "start":
    case "bye":
      body = run && view.v === "bye" ? (
        <div className={beside} data-day-over>
          {today(run.games.length)}
          <div className={words}>
            <h1 className="fk-on-screen text-3xl font-extrabold text-ink sm:text-4xl">{t("play.thatsIt")}</h1>
            <p className="fk-on-screen max-w-md text-xl text-muted">{t("play.bye")}</p>
            <Target label={t("play.thatsIt.home")} onSelect={() => void exit()} className={`${bigBtn} min-h-20 bg-btn text-btn-text`}>
              {t("play.thatsIt.home")}
            </Target>
          </div>
        </div>
      ) : (
        <div className={beside}>
          {run && run.games.length > 0 && view.v === "start" ? today(0, true) : <CloudyOnIsle child={child} mood={view.v === "bye" ? "sleepy" : starting ? "happy" : "wave"} hat={hat} tint={tint} />}
          <div className={words}>
            <h1 className="fk-on-screen text-3xl font-extrabold text-ink sm:text-4xl">{view.v === "bye" ? t("play.bye") : t("play.hello", { name: child.name })}</h1>
            <Target label={view.v === "bye" ? t("play.again") : t("play.start")} onSelect={begin} disabled={starting} className={`${bigBtn} min-h-24 min-w-56 bg-btn text-3xl text-btn-text`}>
              ▶ {view.v === "bye" ? t("play.again") : t("play.start")}
            </Target>
          </div>
        </div>
      );
      break;
    case "map":
      body = <WorldMap child={child} onOpen={openLevel} onTab={(v) => setView({ v })} hat={hat} tint={tint} />;
      break;
    case "level":
      body = <LevelView child={child} levelId={view.levelId} onPlay={(a) => setView({ v: "activity", levelId: view.levelId, activityId: a })} />;
      break;
    case "activity": {
      const a = LEVEL_BY_ID[view.levelId]?.activities.find((x) => x.id === view.activityId);
      const Engine = a ? (ENGINES[a.kind] as ComponentType<EngineProps>) : null;
      const { levelId: lvl, activityId: act } = view;
      body = (
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
          {a && Engine ? <Engine key={a.id} activity={a} onDone={() => finishActivity(lvl, act)} /> : null}
        </div>
      );
      break;
    }
    case "celebrate": {
      const { levelId: lvl, activityId: act } = view;
      body = (
        <div className={beside}>
          {today(runAt + 1)}
          <div className={words}>
            <h1 className="fk-on-screen text-3xl font-extrabold text-ink sm:text-4xl">{t(view.levelDone ? "play.levelDone" : "play.celebrate")}</h1>
            <div className="flex gap-3 text-2xl font-extrabold text-ink">
              {view.stars > 0 && <span className="fk-pop rounded-full bg-sun-soft px-5 py-2">⭐ +{view.stars}</span>}
              {view.coins > 0 && <span className="fk-pop rounded-full bg-surface px-5 py-2">🟡 +{view.coins}</span>}
            </div>
            {run ? nextInRun(runAt + 1) : (
              <div className="flex flex-wrap justify-center gap-4">
                {backToDay && plannedActivity?.activityId === act ? (
                  // B128: back to the day page.
                  <Target label={t("play.backToDay")} onSelect={() => void exit()} className={`${bigBtn} bg-surface text-ink`}>
                    📅 {t("play.backToDay")}
                  </Target>
                ) : (
                  <Target label={t("play.nav.map")} onSelect={() => setView({ v: "map" })} className={`${bigBtn} bg-surface text-ink`}>
                    🗺️ {t("play.nav.map")}
                  </Target>
                )}
                <Target label={t("play.next")} onSelect={() => goNext(lvl, act)} className={`${bigBtn} bg-btn text-btn-text`}>
                  {t("play.next")} ▶
                </Target>
              </div>
            )}
          </div>
        </div>
      );
      break;
    }
    case "trees":
      body = <Trees child={child} onTab={(v) => setView({ v })} />;
      break;
    case "skills":
      body = <SkillGames child={child} onPlay={(g, tier, open) => playSkill(g, tier, open)} onTab={(v) => setView({ v })} />;
      break;
    case "skill": {
      const g = SKILL_GAME_BY_ID[view.gameId];
      const step = g?.steps.find((s) => s.tier === view.tier && s.step === view.step);
      const { gameId, tier, run } = view;
      const seed = daySeed(child.id, localDate(), run ? `${gameId}#${run}` : gameId);
      body = (
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
          {g && step ? <SkillPlay key={`${gameId}-${tier}-${run}`} game={g} step={step} seed={seed} onDone={() => finishSkill(gameId, tier, run)} /> : null}
        </div>
      );
      break;
    }
    case "skillDone": {
      const g = SKILL_GAME_BY_ID[view.gameId];
      const { tier, run } = view;
      body = (
        <div className={beside}>
          {today(runAt + 1)}
          <div className={words}>
            <h1 className="fk-on-screen text-3xl font-extrabold text-ink sm:text-4xl">{t("play.celebrate")}</h1>
            {day ? nextInRun(runAt + 1) : (
              <div className="flex flex-wrap justify-center gap-4">
                {backToDay && plannedGame?.id === view.gameId ? (
                  // B128: back to the day page.
                  <Target label={t("play.backToDay")} onSelect={() => void exit()} className={`${bigBtn} bg-surface text-ink`}>
                    📅 {t("play.backToDay")}
                  </Target>
                ) : (
                  <Target label={t("play.nav.skills")} onSelect={() => setView({ v: "skills" })} className={`${bigBtn} bg-surface text-ink`}>
                    🎯 {t("play.nav.skills")}
                  </Target>
                )}
                {g && (
                  <Target label={t("play.skills.again")} onSelect={() => playSkill(g, tier, true, run + 1)} className={`${bigBtn} bg-btn text-btn-text`}>
                    {t("play.skills.again")} ▶
                  </Target>
                )}
              </div>
            )}
          </div>
        </div>
      );
      break;
    }
    case "test": {
      const { areas } = view;
      body = (
        <StartTest
          child={child}
          areas={areas}
          onArea={() => {
            flush();
            sfx("chime");
          }}
          onDone={() => void finishTest(areas.length)}
        />
      );
      break;
    }
    case "testDone":
      body = (
        <div className={beside}>
          {today(0)}
          <div className={words}>
            <h1 className="fk-on-screen text-3xl font-extrabold text-ink sm:text-4xl">{t("play.celebrate")}</h1>
            {nextInRun(0)}
          </div>
        </div>
      );
      break;
    case "aac":
      body = <Aac child={child} />;
      break;
    case "warmup":
      body = (
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
          <WarmUp
            onDone={() => {
              sfx("chime");
              firstGame();
            }}
          />
        </div>
      );
      break;
    case "shop":
      body = <Shop child={child} />;
      break;
  }

  const fallback = (
    <div className="flex flex-1 flex-col items-center justify-center gap-6">
      <Mascot mood="calm" size={200} hat={hat} tint={tint} />
      <Target label={t("play.oops")} onSelect={() => (run ? playFrom(view.v === "test" ? 0 : runAt + 1) : setView({ v: "map" }))} className={`${bigBtn} bg-btn text-btn-text`}>
        🗺️ {t("play.oops")}
      </Target>
    </div>
  );

  return (
    <PlayContext.Provider value={ctx}>
      <PlayMotion calm={calm}>
      <div
        ref={shellRef}
        className="flex h-dvh flex-col overflow-hidden low:flex-row pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] text-ink"
        style={{ background: cvi ? "var(--cvi-screen)" : (SHOP_BY_ID[child.equipped.bg ?? ""]?.value ?? DEFAULT_BG) }}
      >
        {/* top bar; on a phone held sideways a column at the side */}
        <header className="flex shrink-0 items-center gap-2 px-3 py-2 low:flex-col low:overflow-y-auto low:px-1.5">
          <Target label={t("common.home")} onSelect={leave} className="grid shrink-0 place-items-center rounded-full bg-surface/90 text-ink shadow-soft">
            <House className="size-8" aria-hidden />
          </Target>
          {/* In the day's run there is nowhere to go back to. */}
          {!run && !["start", "bye", "map", "celebrate", "skillDone"].includes(view.v) && (
            <Target label={t("play.back")} onSelect={back} className="grid place-items-center rounded-full bg-surface/90 text-ink shadow-soft">
              <ArrowLeft className="size-8" aria-hidden />
            </Target>
          )}
          {/* A phone's header is full of buttons: the name shows only where there is room for it. */}
          <span className={`ml-1 flex min-w-0 items-center gap-2 rounded-full bg-surface/80 px-3 py-1 text-lg font-extrabold low:hidden ${["start", "bye", "map"].includes(view.v) ? "" : "max-sm:hidden"}`}>
            <span aria-hidden>{child.avatar}</span> <span className="truncate">{child.name}</span>
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-2 low:ml-0 low:mt-auto low:flex-col">
            {(view.v === "map" || view.v === "skills") && <MyColoursButton child={child} onOpen={() => setOverlay("look")} />}
            {["activity", "skill", "test", "celebrate", "skillDone", "warmup"].includes(view.v) && (
              <Target label={t("play.nav.aac")} onSelect={() => setOverlay("aac")} className="grid place-items-center rounded-full bg-surface/90 px-3 text-3xl shadow-soft">
                <span aria-hidden>💬</span>
              </Target>
            )}
            <Target
              scanSkip
              label={t("play.fullscreen")}
              onSelect={fullscreen}
              className="grid place-items-center rounded-full bg-surface/70 text-muted max-sm:hidden low:hidden"
            >
              <Maximize className="size-7" aria-hidden />
            </Target>
            <Target label={t("play.pause")} onSelect={() => setOverlay("menu")} className="grid place-items-center rounded-full bg-surface/90 text-ink shadow-soft">
              <Pause className="size-8" aria-hidden />
            </Target>
          </div>
        </header>

        {/* stage */}
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-3 pb-4 sm:px-6 low:py-2 low:pl-0 low:pr-2">
          <ChildBoundary key={view.v === "activity" ? view.activityId : view.v === "skill" ? `${view.gameId}-${view.run}` : view.v} fallback={fallback}>
            {body}
          </ChildBoundary>
        </main>

        {/* mascot companion */}
        {!cvi && (["level", "skills", "trees", "aac"].includes(view.v) || (view.v === "map" && !islands)) && <Companion dozing={dozing} calm={calm} hat={hat} tint={tint} />}

        {/* child nav */}
        {withNav && (
          <nav className="flex justify-center gap-3 border-t border-surface/60 bg-surface/95 px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 low:flex-col low:justify-start low:gap-1 low:overflow-y-auto low:border-l low:border-t-0 low:px-1.5">
            {(
              [
                ["map", "🗺️", "play.nav.map"],
                ["warmup", "🎈", "warm.title"],
                ["aac", "💬", "play.nav.aac"],
                ["shop", "☁️", "play.nav.shop"],
              ] as const
            ).map(([v, icon, key]) => (
              <Target
                key={v}
                label={t(key)}
                selected={view.v === v || (v === "map" && (view.v === "level" || view.v === "skills" || view.v === "trees"))}
                onSelect={() => setView({ v })}
                className={`flex min-w-24 flex-col items-center justify-center rounded-3xl px-4 font-extrabold ${view.v === v || (v === "map" && (view.v === "level" || view.v === "skills" || view.v === "trees")) ? "bg-primary-soft text-ink" : "text-muted"}`}
              >
                <span className="text-3xl">{icon}</span>
                <span className="text-sm">{t(key)}</span>
              </Target>
            ))}
          </nav>
        )}
      </div>

      {/* overlays */}
      {overlay === "menu" && (
        <div className="fixed inset-0 z-40 grid place-items-center-safe overflow-y-auto fk-veil p-4" role="dialog" aria-modal="true" aria-label={t("play.pause")}>
          <div ref={overlayRef} className="flex w-full max-w-sm flex-col gap-3 rounded-fk-lg bg-surface p-6 shadow-lift low:grid low:max-w-2xl low:grid-cols-2">
            <Target label={t("play.menu.continue")} onSelect={() => setOverlay(null)} className={`${bigBtn} bg-btn text-btn-text`}>
              ▶ {t("play.menu.continue")}
            </Target>
            <Target label={t("play.menu.break")} onSelect={() => setOverlay("break")} className={`${bigBtn} bg-tint text-ink`}>
              😴 {t("play.menu.break")}
            </Target>
            <Target scanSkip label={t("play.fullscreen")} onSelect={fullscreen} className={`${bigBtn} bg-tint text-ink sm:hidden low:block`}>
              {t("play.fullscreen")}
            </Target>
            <Target label={t("play.leave.go")} onSelect={() => void exit("/parent")} className={`${bigBtn} flex items-center justify-center gap-2 bg-surface-2 text-ink`}>
              <House className="size-6" aria-hidden /> {t("play.leave.go")}
            </Target>
          </div>
        </div>
      )}
      {overlay === "leave" && (
        <div className="fixed inset-0 z-40 grid place-items-center-safe overflow-y-auto fk-veil p-4" role="dialog" aria-modal="true" aria-labelledby="fk-leave">
          {/* On a phone held sideways its two buttons stand side by side, so both are on the screen. */}
          <div ref={overlayRef} className="flex w-full max-w-sm flex-col items-center gap-3 rounded-fk-lg bg-surface p-6 text-center shadow-lift low:grid low:max-w-2xl low:grid-cols-2">
            <span className="low:hidden">
              <Mascot mood="wave" size={130} hat={hat} tint={tint} />
            </span>
            <h2 id="fk-leave" className="text-2xl font-extrabold text-ink low:col-span-2">
              {t("play.leave.title")}
            </h2>
            <p className="text-lg text-muted low:col-span-2">{t("play.leave.text")}</p>
            <Target label={t("play.leave.stay")} onSelect={() => setOverlay(null)} className={`${bigBtn} w-full bg-btn text-btn-text`}>
              ▶ {t("play.leave.stay")}
            </Target>
            <Target label={t("play.leave.go")} onSelect={() => void exit("/parent")} className={`${bigBtn} flex w-full items-center justify-center gap-2 bg-tint text-ink`}>
              <House className="size-6" aria-hidden /> {t("play.leave.go")}
            </Target>
          </div>
        </div>
      )}
      {overlay === "aac" && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-bg p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={t("play.nav.aac")}>
          <div ref={overlayRef} className="flex flex-col gap-3">
            <Target label={t("play.menu.continue")} onSelect={() => setOverlay(null)} className={`${bigBtn} self-start bg-btn text-btn-text`}>
              ▶ {t("play.menu.continue")}
            </Target>
            <Aac child={child} />
          </div>
        </div>
      )}
      {overlay === "look" && <MyColoursSheet child={child} onDone={() => setOverlay(null)} sheetRef={overlayRef} />}
      {showBreak && (
        <div className="fixed inset-0 z-40 grid place-items-center-safe overflow-y-auto bg-bg-2/95 p-4" role="dialog" aria-modal="true" aria-label={t("play.break.title")}>
          <div ref={overlayRef} className={panel}>
            <Mascot mood="sleepy" size={220} hat={hat} tint={tint} />
            <div className={words}>
              <h2 className="text-3xl font-extrabold text-ink">{t("play.break.title")}</h2>
              <p className="text-xl text-muted">{t("play.break.body")}</p>
              <div className="flex flex-wrap justify-center gap-4">
                <Target
                  label={t("play.menu.continue")}
                  onSelect={() => {
                    breakStart.current = Date.now();
                    setBreakDue(false);
                    setOverlay(null);
                  }}
                  className={`${bigBtn} bg-btn text-btn-text`}
                >
                  ▶ {t("play.menu.continue")}
                </Target>
                <Target label={t("play.break.finish")} onSelect={finishForToday} className={`${bigBtn} bg-surface text-ink`}>
                  🌙 {t("play.break.finish")}
                </Target>
              </div>
            </div>
          </div>
        </div>
      )}
      {restDay && !offlineBlock && (
        <div className="fixed inset-0 z-40 grid place-items-center-safe overflow-y-auto bg-bg-2/95 p-4" role="dialog" aria-modal="true" aria-label={t("play.rest.title")}>
          <div ref={overlayRef} className={panel}>
            <span className="text-8xl low:hidden" aria-hidden>
              ☁️
            </span>
            <Mascot mood="sleepy" size={180} hat={hat} tint={tint} />
            <div className={words}>
              <h2 className="text-3xl font-extrabold text-ink">{t("play.rest.title")}</h2>
              <p className="text-xl text-muted">{t("play.rest.body")}</p>
              <div className="flex flex-wrap justify-center gap-4">
                <Target label={t("play.nav.aac")} onSelect={() => setOverlay("aac")} className={`${bigBtn} bg-btn text-btn-text`}>
                  💬 {t("play.nav.aac")}
                </Target>
                <Target label={t("play.break.finish")} onSelect={finishForToday} className={`${bigBtn} bg-surface text-ink`}>
                  🌙 {t("play.break.finish")}
                </Target>
              </div>
            </div>
          </div>
        </div>
      )}
      {offlineBlock && (
        <div className="fixed inset-0 z-50 grid place-items-center-safe overflow-y-auto bg-bg/95 p-4" role="status">
          <div ref={overlayRef} className={panel}>
            <Mascot mood="sleepy" size={200} hat={hat} tint={tint} />
            <div className={words}>
              <h2 className="text-3xl font-extrabold text-ink">{t("play.offline")}</h2>
              <p className="text-lg text-muted">{t("play.offline.sub")}</p>
              {/* Cards and voice are on the device, so My Voice keeps working without internet. */}
              {!["start", "bye"].includes(view.v) && (
                <Target label={t("play.nav.aac")} onSelect={() => setOverlay("aac")} className={`${bigBtn} bg-btn text-btn-text`}>
                  💬 {t("play.nav.aac")}
                </Target>
              )}
            </div>
          </div>
        </div>
      )}
      </PlayMotion>
    </PlayContext.Provider>
  );
}
