"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowRight, RotateCcw, Volume2 } from "lucide-react";
import { Mascot } from "@/components/Mascot";
import { useT } from "@/lib/i18n";
import { tellCloudy, useCloudyWatch } from "@/features/play/cloudyWatch";
import { usePlay, type PlayCtx } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { Correct, Enter, RoundDone } from "./anim";
import { Place, Room, useRoom, type Fit } from "./room";

// Shared building blocks for every activity engine: frame, hints, telemetry helpers.

export function shuffle<T>(xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** `n` random picks from `xs` excluding `not`. */
export const pick = <T,>(xs: readonly T[], n: number, not: readonly T[] = []) => shuffle(xs.filter((x) => !not.includes(x))).slice(0, n);

/** Options for Prompt & Options engines: answer + distractors, count = profile.optionCount (min 2). */
export function optionsFor(answer: string, pool: readonly string[], optionCount: number) {
  const n = Math.max(2, Math.min(optionCount, pool.length));
  return shuffle([answer, ...pick(pool, n - 1, [answer])]);
}

/** Base target size (px) scaled by the adaptive profile; never under 76. */
export const sizeFor = (ctx: PlayCtx, base = 132) => Math.max(76, Math.round(base * ctx.profile.targetScale));

export function useActT() {
  return useT(usePlay().uiLang);
}

/** `setTimeout` that is cancelled when the component unmounts (no speech after the child has left a round). */
export function useLater() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const set = timers.current;
    return () => set.forEach(clearTimeout);
  }, []);
  return (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
}

/** Latency clock for the current round: call `reset()` when a round is shown, `ms()` on an answer. */
export function useClock() {
  const t0 = useRef(0);
  useEffect(() => {
    t0.current = performance.now();
  }, []);
  return {
    reset: () => void (t0.current = performance.now()),
    ms: () => Math.round(performance.now() - t0.current),
  };
}

/** Mistakes before the right answer pulses, and before the other answers fade (5 Oct brief, games spec §1). */
export const PULSE_AFTER = 2;
export const FADE_AFTER = 4;

/**
 * Hint state per round (5 Oct brief): after 2 mistakes the right answer gently pulses, after 4 the others fade, so
 * every round ends in success. A child who needs more help (hint level 3) gets the pulse after the first mistake,
 * and from level 2 also after an idle wait; level 3 also re-speaks the prompt after a miss. Remount (key) per round
 * to reset, or call `reset()` when one board moves on to its next item.
 */
export function useHint(onRespeak?: () => void) {
  const ctx = usePlay();
  const [misses, setMisses] = useState(0);
  const [idle, setIdle] = useState(false);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (ctx.profile.hintLevel < 2) return;
    // ponytail: fixed waits; children with CP often need 3–10 s to start a movement, and scanning needs a full
    // cycle. Upgrade path: scale with the child's own median latency once the profile carries it.
    const id = setTimeout(() => setIdle(true), ctx.access === "touch" ? 4000 : 8000);
    return () => clearTimeout(id);
  }, [ctx.profile.hintLevel, ctx.access, run]);
  const show = misses >= (ctx.profile.hintLevel >= 3 ? 1 : PULSE_AFTER) || idle;
  const fade = misses >= FADE_AFTER;
  // The try records the strongest hint shown: "shimmer" (the pulse), then "fade".
  const told = useRef(0);
  const level = fade ? 2 : show ? 1 : 0;
  useEffect(() => {
    for (; told.current < level; told.current++) ctx.emit({ type: "hint_shown", levelId: ctx.levelId, activityId: ctx.activityId });
  }, [level, ctx]);
  return {
    show,
    fade,
    misses,
    miss() {
      setMisses((m) => m + 1);
      if (ctx.profile.hintLevel >= 3) onRespeak?.();
    },
    /** B155: the child (or the adult) asked for help: the pulse shows at once, as after a wait. */
    ask() {
      setIdle(true);
    },
    reset() {
      setMisses(0);
      setIdle(false);
      told.current = 0;
      setRun((r) => r + 1);
    },
  };
}

/** Emit a select/key event with the shared fields filled in. */
export function answer(ctx: PlayCtx, e: { target: string; actual: string; correct?: boolean; latencyMs: number; info?: SelectInfo; type?: "select" | "key"; quiet?: boolean }) {
  ctx.emit({
    type: e.type ?? "select",
    levelId: ctx.levelId,
    activityId: ctx.activityId,
    target: e.target,
    actual: e.actual,
    correct: e.correct,
    latencyMs: e.latencyMs,
    offsetRatio: e.info?.offsetRatio,
    pointerType: e.info?.pointerType,
  });
  // `quiet`: intermediate correct steps (e.g. one letter of a word) don't trigger praise.
  // `correct` undefined = a step that cannot fail (tracing): no accuracy/BKT evidence, reacts as success.
  const ok = e.correct ?? true;
  if (e.quiet && ok) return;
  ctx.react(ok ? "success" : "try");
  tellCloudy(ok ? "yes" : "try");
}

export function Dots({ total, done }: { total: number; done: number }) {
  const t = useActT();
  return (
    // Many dots (a 5×5 puzzle has 25) get smaller and may wrap, so the title row keeps its width on a phone.
    <div className={`flex min-w-0 flex-wrap items-center justify-center ${total > 10 ? "gap-1" : "gap-2"}`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={t("act.progress", { n: done, total })}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`rounded-full transition-all ${total > 10 ? (i === done ? "size-3 bg-sun ring-2 ring-surface" : `size-2 ${i < done ? "bg-primary" : "bg-edge/40"}`) : i < done ? "size-3 bg-primary" : i === done ? "size-4 bg-sun ring-4 ring-surface" : "size-3 bg-edge/40"}`}
        />
      ))}
    </div>
  );
}

/** The words on a button of the action corner. On a phone held sideways there is only room for its picture. */
export const CornerWords = ({ children }: { children: ReactNode }) => <span className="low:hidden">{children}</span>;

/** Shows or says something once more: a quiet full-size child target in the action corner, reachable by switch scanning. */
export function AgainButton({ label, onSelect, disabled }: { label: string; onSelect: () => void; disabled?: boolean }) {
  return (
    <Target label={label} onSelect={onSelect} disabled={disabled} className="fk-do2 flex items-center justify-center gap-2 px-7 text-lg disabled:opacity-40 low:px-0">
      <RotateCcw className="size-6 shrink-0 low:size-8" aria-hidden /> <CornerWords>{label}</CornerWords>
    </Target>
  );
}

/** "Watch again" for Stage & Replay games. */
export function WatchAgain(p: { onSelect: () => void; disabled?: boolean }) {
  return <AgainButton label={useActT()("act.watch_again")} {...p} />;
}

/**
 * What the question is about is only heard: a big round button to hear it again, as often as the child likes. Switch
 * scanning has the one beside the title for that.
 */
export function Listen({ text }: { text: string }) {
  const ctx = usePlay();
  const t = useActT();
  const { w, h } = useRoom();
  const s = Math.round(Math.max(76, Math.min(148, w * 0.5, h)));
  return (
    <Target label={t("act.replay")} onSelect={() => ctx.say(text, ctx.learnLang)} scanSkip className="fk-listen grid shrink-0 place-items-center" style={{ width: s, height: s }}>
      <Volume2 size={Math.round(s * 0.5)} strokeWidth={2.4} aria-hidden />
    </Target>
  );
}

/**
 * The round's Next / Done button, bottom right. B150 (Update 6): the Enter key presses it, wherever the focus is
 * (except a text field, and a button beside the cards that has the keyboard's focus, like Pause or My Voice: Enter
 * presses that one, B228), as long as switch scanning is off (scanning owns Enter). `pulse` asks for it with a soft
 * glow that only fades in and out: no dashed outline and no change of size.
 */
export function ActionButton({ label, onSelect, pulse }: { label: string; onSelect: () => void; pulse?: boolean }) {
  const ctx = usePlay();
  const wrap = useRef<HTMLSpanElement>(null);
  const scanning = ctx.access === "scan";
  useEffect(() => {
    if (scanning) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat || e.defaultPrevented) return;
      const a = document.activeElement;
      if (a instanceof HTMLElement && a.closest("input,select,textarea,[contenteditable],dialog")) return;
      if (a instanceof HTMLElement && a.matches("button:focus-visible, a:focus-visible") && !a.closest("[data-cards]")) return;
      const b = wrap.current?.querySelector("button");
      if (!b || b.disabled || !b.isConnected) return;
      // Before the focused button's own Enter (a card tapped a moment ago would be pressed again otherwise).
      e.preventDefault();
      e.stopPropagation();
      b.click(); // detail 0: Target takes it as a keyboard press, with the usual debounce
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [scanning]);
  return (
    <span ref={wrap} className="contents">
      <Target label={label} onSelect={onSelect} className={`fk-act fk-do flex items-center justify-center gap-3 pl-9 pr-6 text-xl low:px-0 ${pulse ? "fk-nudge" : ""}`}>
        <CornerWords>{label}</CornerWords> <ArrowRight className="size-6 low:size-9" aria-hidden />
      </Target>
    </span>
  );
}

/** Cloudy beside the cards (B240), where: `.fk-watcher` in globals.css; what he does: features/play/cloudyWatch.ts. */
function Watcher({ still }: { still?: boolean }) {
  const { him, support } = usePlay();
  const { him: ref, act, face } = useCloudyWatch({ still, calm: support?.calm });
  return (
    <span ref={ref} className="fk-watcher" aria-hidden>
      <Mascot act={act} face={face} hat={him?.hat} tint={him?.tint} size="fill" float={false} label="" />
    </span>
  );
}

/**
 * The rounded card every engine lives in (design archetypes A–E): in the islands look a piece of sky over a meadow.
 * Progress dots + replay on top, prompt, stage, action button bottom-right.
 * Speaks `speak` (defaults to the prompt) whenever `speakKey` changes — pass the round index in it.
 */
export function Frame({
  prompt,
  speak,
  speakKey,
  done,
  total,
  children,
  action,
  alone,
  still,
  fit,
  wide,
}: {
  prompt: string;
  speak?: [string, "learn" | "ui"][];
  speakKey?: string;
  done: number;
  total: number;
  children: ReactNode;
  action?: ReactNode;
  /** Cloudy already plays in this game: no second one on the meadow. */
  alone?: boolean;
  /** A game for quick eyes: Cloudy does not move while it runs. */
  still?: boolean;
  /** B241: the game fills all the room between its title and its button (room.tsx) and needs at least so many px. */
  fit?: Fit;
  /** A long picture (a number line, a street): it keeps out of Cloudy's place by standing above him, not beside. */
  wide?: boolean;
}) {
  const ctx = usePlay();
  const t = useActT();
  const lines = speak ?? [[prompt, "ui"] as [string, "ui"]];
  const sayAll = () => {
    // One utterance per language; the learn-language words are queued so a long instruction is never cut off.
    const ui = lines.filter(([, l]) => l === "ui").map(([s]) => s).join(". ");
    const learn = lines.filter(([, l]) => l === "learn").map(([s]) => s).join(". ");
    if (ui) ctx.say(ui, ctx.uiLang);
    if (learn) ctx.say(learn, ctx.learnLang, !!ui);
  };
  const key = `${speakKey ?? ""}|${lines.map((l) => l[0]).join("|")}`;
  const said = useRef("");
  useEffect(() => {
    if (said.current === key) return;
    said.current = key;
    sayAll();
  });
  // Round done (B81): stars float up whenever the progress dots move on.
  const [stars, setStars] = useState({ done, at: 0 });
  if (done !== stars.done) setStars({ done, at: done > stars.done ? stars.at + 1 : stars.at });
  const over = still && total > 0 && done >= total;
  useEffect(() => {
    if (over) tellCloudy("over");
  }, [over]);

  return (
    // On a short, wide screen (`short`, B66) the prompt sits beside the speaker button and the action button floats
    // over the bottom corner instead of keeping an empty row, so the whole game fits without scrolling.
    // On a phone held sideways (`low`) dots and prompt share one row, and the speaker stands at the side, above that button.
    <section className="fk-play relative flex h-full min-h-[480px] w-full flex-1 flex-col fk-card p-4 sm:p-6 short:min-h-0 short:p-3 low:p-2">
      <span className="fk-meadow" aria-hidden />
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 low:flex low:min-h-10 low:flex-wrap low:justify-center low:pl-16 low:pr-24">
        <span className="w-[76px] short:row-span-2 low:hidden" />
        <div className="flex min-w-0 justify-center"><Dots total={total} done={done} /></div>
        <Target label={t("act.replay")} onSelect={sayAll} className="fk-do2 grid place-items-center short:row-span-2 low:absolute low:right-2 low:top-2">
          <Volume2 className="size-8" aria-hidden />
        </Target>
        <h2 className="col-span-3 mt-2 text-balance text-center text-2xl font-extrabold text-ink sm:text-3xl short:col-span-1 short:col-start-2 short:mt-1 short:text-2xl low:mt-0 low:text-xl">{prompt}</h2>
      </div>
      {/* Enter (B81): the round's cards and options slide in one after another. */}
      <div data-cards className="contents">
        {fit === undefined ? (
          <Enter className="flex flex-1 flex-col items-center justify-center gap-6 py-4 short:gap-3 short:py-2">{children}</Enter>
        ) : (
          <Place fit={fit} alone={alone} wide={wide}>
            {children}
          </Place>
        )}
      </div>
      <div className="fk-play-foot flex min-h-[84px] items-center gap-2 short:pointer-events-none short:absolute short:inset-x-3 short:bottom-3 short:min-h-0 short:[&>*]:pointer-events-auto">
        {!alone && <Watcher still={still} />}
        <span className="pointer-events-none! flex-1" />
        {action}
      </div>
      {stars.at > 0 && <RoundDone key={stars.at} />}
    </section>
  );
}

/** How many times a game's "Watch how to play" opens by itself on this device (B157). */
const HOWTO_TIMES = 3;
const howtoKey = (game: string) => `fk_howto_${game}`;
const seenTimes = (game: string) => {
  try {
    return Number(localStorage.getItem(howtoKey(game)) ?? 0);
  } catch {
    return HOWTO_TIMES; // no storage: no example
  }
};
const noSubscribe = () => () => {};
/**
 * Whether the game's example still opens by itself on this device (the first 3 times the game is played). `ready` is
 * false on the server and in the first render (the device's count is not known there): show nothing yet.
 */
export function useHowTo(game: string) {
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [first] = useState(() => (typeof window === "undefined" ? HOWTO_TIMES : seenTimes(game)));
  const [closed, setClosed] = useState(false);
  return {
    ready,
    show: ready && !closed && first < HOWTO_TIMES,
    done() {
      try {
        localStorage.setItem(howtoKey(game), String(seenTimes(game) + 1));
      } catch {}
      setClosed(true);
    },
  };
}

/**
 * "Watch how to play" (B157, Update 6): before a game whose rule is not obvious, a short example plays by itself, a
 * step every few seconds, each step's line said aloud, again and again until "Let's play!" (or Enter). Nothing to get
 * right or wrong here: it only shows.
 */
export function HowTo({ steps, onPlay }: { steps: { say: string; view: ReactNode }[]; onPlay: () => void }) {
  const t = useActT();
  const [k, setK] = useState(0);
  const [loop, setLoop] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => {
      if (k + 1 < steps.length) setK(k + 1);
      else {
        setK(0);
        setLoop((x) => x + 1);
      }
    }, k + 1 < steps.length ? 3200 : 4200);
    return () => clearTimeout(id);
  }, [k, steps.length]);
  useEffect(() => tellCloudy("look"), [k]);
  return (
    <Frame
      prompt={t("act.howto.title")}
      speak={[[steps[k].say, "ui"]]}
      speakKey={`how${loop}-${k}`}
      done={k}
      total={steps.length}
      action={<ActionButton label={t("act.howto.play")} onSelect={onPlay} pulse />}
      fit={260}
    >
      <Shown {...steps[k]} k={k} />
    </Frame>
  );
}
/** One step of the example: its picture, and under it the line that is said (up to three rows of words). */
function Shown({ say, view, k }: { say: string; view: ReactNode; k: number }) {
  const { w, h } = useRoom();
  return (
    <div className="flex flex-col items-center gap-4 short:gap-3" data-howto={k}>
      <Room value={{ w, h: h - 112 }}>{view}</Room>
      <p className="max-w-xl text-center text-xl font-extrabold text-ink sm:text-2xl" aria-live="polite">
        {say}
      </p>
    </div>
  );
}

/**
 * Soft card that holds an option picture. `state` drives the calm selected/solved looks — never red. `faded`: after
 * 4 mistakes the other answers fade and rest, so the right one is all that is left to choose (and to scan).
 */
export function OptionCard({
  label,
  size,
  onSelect,
  pulse,
  state,
  children,
  disabled,
  faded,
  height,
  bare,
}: {
  label: string;
  size: number | string;
  onSelect: (info: SelectInfo) => void;
  pulse?: boolean;
  state?: "solved" | "tried";
  children: ReactNode;
  disabled?: boolean;
  faded?: boolean;
  /** A wide card (a word, a number line mark): its height; `size` is then the width. */
  height?: number | string;
  /** The picture alone, without a card behind it (a balloon). */
  bare?: boolean;
}) {
  return (
    <Target
      label={label}
      onSelect={onSelect}
      pulse={pulse}
      disabled={disabled || faded}
      scanSkip={faded}
      selected={state === "solved"}
      className={`${bare ? "fk-bare" : "fk-opt"} grid place-items-center transition ${state === "solved" ? (bare ? "" : "fk-opt-ok") : faded ? "opacity-25" : state === "tried" ? "opacity-70" : ""}`}
      style={{ width: size, height: height ?? size }}
    >
      <Correct on={state === "solved"}>{children}</Correct>
    </Target>
  );
}
