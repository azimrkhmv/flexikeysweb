"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ItemArt, itemLabel } from "@/components/ItemArt";
import { sfx } from "@/lib/audio";
import { usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { ChoiceEngine, useSolved, type ChoiceSpec } from "./choice";
import { Train } from "./drawings";
import { ActionButton, answer, Frame, OptionCard, pick, shuffle, useActT, useClock, useHint, WatchAgain } from "./kit";
import type { EngineProps } from "./registry";
import { Cards, Filled, Under } from "./room";
import { Gap, Shelf, Standing } from "./things";

// Archetype B (Stage & Replay): watch something, then repeat or recall it.

const STEP_MS = 1000;
const STEP_MS_CVI = 2000; // children with CVI often need seconds before they look
const STEP_MS_SAID = 1300; // a picture whose word is said: time for the word

/**
 * Watch → repeat state machine shared by `sequence` and `light_path`. No time limit to answer. `expect` is the order to
 * tap, when it is not the order shown (backward, or forward then backward).
 */
export function useSequence(seq: string[], onSolved: () => void, expect: string[] = seq, name?: (id: string) => string) {
  const ctx = usePlay();
  const clock = useClock();
  const [phase, setPhase] = useState<"watch" | "repeat" | "solved">("watch");
  const [lit, setLit] = useState(-1);
  const [pos, setPos] = useState(0);
  const [run, setRun] = useState(0);
  const hint = useHint();

  // B151 (Update 6): with `name`, each picture's word is said as it lights up ("Carrot", "Lion"), in the learning
  // language, queued after the instruction, so hearing helps to keep the order in mind. The words get a longer step.
  const step = ctx.support?.cvi ? STEP_MS_CVI : name ? STEP_MS_SAID : STEP_MS;
  useEffect(() => {
    if (phase !== "watch") return;
    const timers = seq.map((id, k) =>
      setTimeout(() => {
        setLit(k);
        if (name) ctx.say(name(id), ctx.learnLang, true);
        else sfx("pop");
      }, 900 + k * step),
    );
    timers.push(
      setTimeout(() => {
        setLit(-1);
        setPhase("repeat");
        clock.reset();
      }, 900 + seq.length * step),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- replay is driven by `run`
  }, [phase, run, seq, step]);

  return {
    phase,
    lit,
    pos,
    replay() {
      if (phase === "solved") return;
      setPhase("watch");
      setRun((r) => r + 1);
    },
    tap(id: string, info: SelectInfo) {
      if (phase !== "repeat") return;
      const expected = expect[pos];
      const correct = id === expected;
      const finished = correct && pos + 1 === expect.length;
      answer(ctx, { target: expected, actual: id, correct, latencyMs: clock.ms(), info, quiet: !finished });
      if (!correct) return hint.miss();
      clock.reset();
      hint.reset();
      setPos(pos + 1);
      if (finished) {
        setPhase("solved");
        onSolved();
      }
    },
    hintId: hint.show && phase === "repeat" ? expect[pos] : null,
    /** After 4 mistakes on one item only the next right one is left to choose. */
    fadeExcept: hint.fade && phase === "repeat" ? expect[pos] : null,
  };
}

function Rounds<T>({ make, count, render, onDone }: { make: () => T; count: number; render: (spec: T, i: number, next: () => void, last: boolean) => ReactNode; onDone: () => void }) {
  const [specs] = useState(() => Array.from({ length: count }, make));
  const [i, setI] = useState(0);
  const last = i + 1 >= count;
  return <>{render(specs[i], i, () => (last ? onDone() : setI(i + 1)), last)}</>;
}

// ---------------------------------------------------------------- sequence
export function Sequence({ activity, onDone }: EngineProps<"sequence">) {
  return (
    <Rounds
      count={3}
      make={() => pick(activity.items, Math.min(activity.length, activity.items.length))}
      onDone={onDone}
      render={(seq, i, next, last) => <SequenceRound key={i} seq={seq} options={activity.items} index={i} next={next} last={last} />}
    />
  );
}

/**
 * One sequence round: the pictures look out of the wagons of a little train, one after another; then the child loads the
 * train again. `order` (skill games): "backward" taps the pictures from the last to the first, "both" first in order and
 * then backward; the wagons fill from the right when going backward.
 */
export function SequenceRound({
  seq,
  options,
  index,
  next,
  last,
  total = 3,
  order = "forward",
}: {
  seq: string[];
  options: string[];
  index: number;
  next: () => void;
  last: boolean;
  total?: number;
  order?: "forward" | "backward" | "both";
}) {
  const ctx = usePlay();
  const t = useActT();
  const [solved, setSolved] = useState(false);
  const [expect] = useState(() => (order === "forward" ? seq : order === "backward" ? [...seq].reverse() : [...seq, ...[...seq].reverse()]));
  const s = useSequence(seq, () => setSolved(true), expect, (id) => itemLabel(id, ctx.learnLang, t));
  const watching = s.phase === "watch";
  // Going backward: in "both" once the first pass is done.
  const back = order === "backward" || (order === "both" && s.pos >= seq.length);
  const done = back ? s.pos - (order === "both" ? seq.length : 0) : s.pos;

  return (
    <Frame
      prompt={t(watching ? "act.sequence.watch" : back ? "act.skill.seq.back" : "act.sequence.repeat")}
      speakKey={`r${index}${back ? "b" : ""}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved ? <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse /> : <WatchAgain onSelect={s.replay} disabled={watching} />}
      fit={[Math.ceil(options.length / 4) * 72 + 92, Math.ceil(options.length / 4) * 72]}
    >
      <Under
        share={0.36}
        picture={
          <Train n={seq.length}>
            {(k, size) => (
              <span className="fk-window grid place-items-center" style={{ width: size, height: size }}>
                {(watching ? s.lit === k : solved || (back ? k >= seq.length - done : k < done)) && (
                  <span className="fk-pop">
                    <ItemArt id={seq[k]} size={Math.round(size * 0.76)} />
                  </span>
                )}
              </span>
            )}
          </Train>
        }
      >
        <Cards ids={options} max={Math.round(170 * ctx.profile.targetScale)} gap={options.length > 6 ? 12 : 12 + ctx.profile.spacing}>
          {(id, size) => (
            <OptionCard label={itemLabel(id, ctx.learnLang, t)} size={size} disabled={watching || solved} onSelect={(info) => s.tap(id, info)} pulse={s.hintId === id} faded={!!s.fadeExcept && s.fadeExcept !== id}>
              <ItemArt id={id} size={Math.round(size * 0.74)} />
            </OptionCard>
          )}
        </Cards>
      </Under>
    </Frame>
  );
}

// ---------------------------------------------------------------- soft star (B151)
const STAR_POINTS = Array.from({ length: 10 }, (_, k) => {
  const r = k % 2 ? 4.6 : 9.6;
  const a = (Math.PI / 5) * k - Math.PI / 2;
  return `${(12 + r * Math.cos(a)).toFixed(2)},${(12.6 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

/**
 * B151 (Update 6): the stars of the light-path games are drawn as stars, not dots. The thick round-joined outline in
 * the same colour rounds every tip, so the star stays soft and warm, never sharp. Lit: bigger, gold and with
 * a warm glow; resting: a small white star with the game's edge.
 */
export function SoftStar({ on, size }: { on: boolean; size: number | string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={`block transition-all duration-300 ${on ? "fk-glow" : ""}`}
      style={{ width: size, height: size, overflow: "visible" }}
    >
      <polygon
        points={STAR_POINTS}
        strokeLinejoin="round"
        strokeWidth={on ? 3.2 : 2.6}
        style={{ fill: on ? "var(--pic-gold2)" : "var(--gameCloud)", stroke: on ? "var(--pic-gold2)" : "var(--gameEdge)" }}
      />
    </svg>
  );
}

// ---------------------------------------------------------------- light path (design game 11)
const STARS: [number, number][] = [
  [12, 62], [28, 30], [44, 70], [58, 36], [74, 64], [88, 28],
];

export function LightPath({ activity, onDone }: EngineProps<"light_path">) {
  return (
    <Rounds
      count={3}
      make={() => pick(STARS.map((_, k) => `star${k}`), Math.min(activity.length, STARS.length))}
      onDone={onDone}
      render={(seq, i, next, last) => <LightRound key={i} seq={seq} index={i} next={next} last={last} />}
    />
  );
}

function LightRound({ seq, index, next, last }: { seq: string[]; index: number; next: () => void; last: boolean }) {
  const t = useActT();
  const [solved, setSolved] = useState(false);
  const s = useSequence(seq, () => setSolved(true));
  const watching = s.phase === "watch";
  const at = (id: string) => STARS[Number(id.slice(4))];
  const done = seq.slice(0, watching ? 0 : s.pos);

  return (
    <Frame
      prompt={t(watching ? "act.light_path.watch" : "act.light_path.repeat")}
      speakKey={`r${index}`}
      done={index + (solved ? 1 : 0)}
      total={3}
      action={solved ? <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse /> : <WatchAgain onSelect={s.replay} disabled={watching} />}
      fit={[230, 160]}
    >
      <Filled>
        {({ w, h }) => {
          const high = Math.min(h, Math.round(w * 1.1));
          const wide = Math.min(w, high * 2);
          const px = (id: string) => at(id).map((v, k) => Math.round((v / 100) * (k ? high : wide)));
          // As big as it can be without two stars touching or one leaving the sky.
          const star = Math.floor(Math.max(60, Math.min(136, wide * 0.23, high * 0.52, Math.hypot(wide * 0.14, high * 0.28))));
          return (
            <div className="fk-sky relative overflow-hidden rounded-fk-lg" style={{ width: wide, height: high }}>
              <svg viewBox={`0 0 ${wide} ${high}`} className="absolute inset-0 size-full" aria-hidden>
                <polyline points={done.map((id) => px(id).join(",")).join(" ")} fill="none" stroke="var(--pic-gold2)" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 14" />
              </svg>
              {STARS.map((_, k) => {
                const id = `star${k}`;
                const [x, y] = px(id);
                const on = (watching && seq[s.lit] === id) || done.includes(id);
                const rest = !!s.fadeExcept && s.fadeExcept !== id;
                return (
                  <Target
                    key={id}
                    label={t("act.star", { n: k + 1 })}
                    disabled={watching || solved || rest}
                    scanSkip={rest}
                    onSelect={(info) => s.tap(id, info)}
                    pulse={s.hintId === id}
                    className={`absolute grid place-items-center rounded-full ${rest && !on ? "opacity-25" : "disabled:opacity-100"}`}
                    style={{ left: x - star / 2, top: y - star / 2, width: star, height: star, minWidth: 60, minHeight: 60 }}
                  >
                    <SoftStar on={on} size={Math.round(star * (on ? 0.78 : 0.5))} />
                  </Target>
                );
              })}
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}

// ---------------------------------------------------------------- what's missing (design game 12)
export function Missing({ activity, onDone }: EngineProps<"missing">) {
  return (
    <Rounds
      count={3}
      make={() => {
        const shown = pick(activity.items, Math.min(4, activity.items.length));
        return { shown, gone: shown[Math.floor(Math.random() * shown.length)] };
      }}
      onDone={onDone}
      render={(spec, i, next) => <MissingRound key={i} {...spec} pool={activity.items} index={i} next={next} />}
    />
  );
}

/** The least height of a shelf alone on the screen: four things to a plank on the smallest phone. */
export const shelfFit = (n: number): [number, number] => [Math.ceil(n / 4) * 88 + 24, Math.ceil(n / 6) * 88 + 24];

/** The things to remember, on their shelf. `gone`: the empty places; `asked`: the one asked about, which gets its thing back once it is found. */
export function ThingShelf({ ids, gone = [], asked }: { ids: string[]; gone?: number[]; asked?: number }) {
  const solved = useSolved();
  return (
    <Shelf n={ids.length} max={190} least={44}>
      {(k, size) => {
        const art = <ItemArt id={ids[k]} size={Math.round(size * 0.86)} />;
        if (!gone.includes(k)) return <Standing size={size}>{art}</Standing>;
        return (
          <span className="grid place-items-center" style={{ width: size, height: size }}>
            <Gap size={Math.round(size * 0.86)} quiet={k !== asked}>
              {k === asked && solved && <ItemArt id={ids[k]} size={Math.round(size * 0.72)} />}
            </Gap>
          </span>
        );
      }}
    </Shelf>
  );
}

function MissingRound({ shown, gone, pool, index, next }: { shown: string[]; gone: string; pool: string[]; index: number; next: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const [looking, setLooking] = useState(true);
  const [spec] = useState<ChoiceSpec>(() => {
    const n = Math.max(2, Math.min(ctx.profile.optionCount, pool.length));
    const others = pick(pool, n - 1, [gone, ...shown]);
    const fill = pick(shown, n - 1 - others.length, [gone]);
    const at = shown.indexOf(gone);
    return { answer: gone, options: shuffle([gone, ...others, ...fill]), prompt: t("act.missing"), stage: <ThingShelf ids={shown} gone={[at]} asked={at} />, share: 0.44, least: 110 };
  });

  if (looking)
    return (
      <Frame
        prompt={t("act.missing.look")}
        speakKey={`look${index}`}
        done={index}
        total={3}
        action={<ActionButton label={t("act.ready")} onSelect={() => setLooking(false)} />}
        fit={shelfFit(shown.length)}
      >
        <ThingShelf ids={shown} />
      </Frame>
    );
  return <ChoiceEngine rounds={[spec]} onDone={next} offset={index} total={3} />;
}
