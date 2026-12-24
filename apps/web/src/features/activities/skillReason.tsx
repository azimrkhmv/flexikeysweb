"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ItemArt, itemLabel, times } from "@/components/ItemArt";
import { usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { CIRCLE, E, N, S, turn, W, watered, wet, type BalanceRound, type Clue, type LogicHousesRound, type NextPatternRound, type PipesRound, type Scale } from "@/lib/games/reasoning";
import { ChoiceEngine, PromptCard, type ChoiceSpec } from "./choice";
import { ActionButton, answer, denseSize, Frame, sizeFor, useActT, useClock, useHint } from "./kit";
import { Series, useBox, type PlayerProps } from "./skillKit";
import { ringStyle, WATER_COLOURS } from "@/content/taskColors";

// Players of the new Reasoning games (games spec 8 Nov 2026, §6.4).

// ---------------------------------------------------------------- next_pattern
export function NextPatternPlayer({ rounds, onDone }: PlayerProps<"next_pattern">) {
  const ctx = usePlay();
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({ answer: r.answer, options: r.options, prompt: t(r.mode === "grid" ? "act.skill.next.grid" : "act.skill.next"), size: denseSize(ctx, r.options.length, 120), stage: <Pattern r={r} /> })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

const Gap = ({ size }: { size: string }) => (
  <span className="grid place-items-center rounded-xl border-4 border-dashed border-hill1 bg-surface font-extrabold text-muted" style={{ width: size, height: size, fontSize: `calc(${size} * 0.5)` }} aria-hidden>
    ?
  </span>
);
/** The row with a gap at its end, or the grid with its last cell empty. */
function Pattern({ r }: { r: NextPatternRound }) {
  if (r.mode === "grid") {
    const n = r.size!;
    const cell = `min(${n === 2 ? 84 : 68}px, ${n === 2 ? 12 : 8.5}dvh)`;
    return (
      <div className="grid gap-1.5 rounded-fk-lg bg-surface-2 p-2 shadow-inner" style={{ gridTemplateColumns: `repeat(${n}, ${cell})` }}>
        {r.seq.map((id, k) =>
          k === r.seq.length - 1 ? (
            <Gap key={k} size={cell} />
          ) : (
            <span key={k} className="grid place-items-center rounded-xl bg-surface" style={{ width: cell, height: cell }}>
              <ItemArt id={id} size={times(cell, 0.78)} />
            </span>
          ),
        )}
      </div>
    );
  }
  const n = r.seq.length + 1;
  const cell = `min(60px, calc((100vw - 96px) / ${n}))`;
  return (
    <div className="flex items-center justify-center gap-1 rounded-fk-lg bg-surface-2 p-2 shadow-inner">
      {r.seq.map((id, k) => (
        <ItemArt key={k} id={id} size={cell} />
      ))}
      <Gap size={cell} />
    </div>
  );
}

// ---------------------------------------------------------------- balance
export function BalancePlayer({ rounds, onDone }: PlayerProps<"balance">) {
  const ctx = usePlay();
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => {
      const many = r.options.length > 2;
      const key = r.ask === "count" ? "act.skill.balance.count" : r.ask === "heavy" ? (many ? "act.skill.balance.heaviest" : "act.skill.balance.heavy") : many ? "act.skill.balance.lightest" : "act.skill.balance.light";
      return { answer: r.answer, options: r.options, prompt: t(key), size: denseSize(ctx, r.options.length, 110), stage: <Scales r={r} /> };
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

function Scales({ r }: { r: BalanceRound }) {
  // Three scales (two plus the question) sit two to a row on a phone.
  const n = r.scales.length + (r.ask === "count" ? 1 : 0);
  const small = n > 2;
  const two = n === 2;
  return (
    <div className="flex max-w-3xl flex-wrap items-end justify-center gap-x-2 gap-y-2 sm:gap-x-6">
      {r.scales.map((s, k) => (
        <ScaleArt key={k} s={s} small={small} two={two} />
      ))}
      {r.ask === "count" && <ScaleArt s={{ left: r.asked!, right: [], tilt: 0 }} small={small} two={two} right={<span className="flex items-center gap-0.5 text-2xl font-extrabold text-ink"><ItemArt id={CIRCLE} size={30} />×?</span>} />}
    </div>
  );
}
/** A simple scale: a beam on a stand, the heavier pan lower. Pictures sit in the pans. */
function ScaleArt({ s, right, small, two }: { s: Scale; right?: ReactNode; small?: boolean; two?: boolean }) {
  const many = Math.max(s.left.length, s.right.length);
  const item = many > 3 ? 24 : many > 1 ? (small || two ? 28 : 36) : small || two ? 38 : 50;
  const pan = (xs: string[], dy: number, extra?: ReactNode) => (
    <div className={`flex ${small ? "w-[66px]" : two ? "w-[112px] max-sm:w-[66px]" : "w-[112px]"} flex-col items-center transition-transform duration-500`} style={{ transform: `translateY(${dy}px)` }}>
      <div className="flex min-h-[40px] flex-wrap items-end justify-center gap-0.5">{extra ?? xs.map((x, k) => <ItemArt key={k} id={x} size={item} />)}</div>
      <div className="h-2.5 w-full rounded-b-full bg-hill2 shadow-soft" />
    </div>
  );
  return (
    <div className="flex flex-col items-center" aria-hidden>
      <div className="flex items-end gap-1">
        {pan(s.left, s.tilt * -10)}
        {pan(s.right, s.tilt * 10, right)}
      </div>
      <div className={`h-2.5 ${small ? "w-[134px]" : two ? "w-[216px] max-sm:w-[134px]" : "w-[216px]"} rounded-full bg-trunk transition-transform duration-500`} style={{ transform: `rotate(${s.tilt * 6}deg)` }} />
      <div className={`${small ? "h-5" : "h-8"} w-3 bg-trunk`} />
      <div className="h-2 w-16 rounded-full bg-trunk" />
    </div>
  );
}

// ---------------------------------------------------------------- pipes
export function PipesPlayer({ rounds, onDone }: PlayerProps<"pipes">) {
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <PipesBoard key={i} r={r} next={next} last={last} />} />;
}

const GAP = 3;
const SIDE = 38; // the column for the tap and the flowers beside the board
/**
 * Turn pieces until water runs from the tap to every flower. A tap (or a switch select) turns a piece a quarter.
 * Turning a piece of the made path the right way is a step forward; turning a spare piece, or one that was already
 * right, is a wrong turn: after 2 a wrong piece pulses, after 4 the pieces that need no turn fade. On a phone a big
 * board shows some columns at a time, with "Look left / right" (no scrolling).
 */
function PipesBoard({ r, next, last }: { r: PipesRound; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const { attach, w: boxW, h: boxH } = useBox();
  const [cells, setCells] = useState(r.start);
  const [from, setFrom] = useState(0);
  const solved = watered(r, cells);
  const water = wet(r, cells);
  const wrongPiece = cells.findIndex((m, i) => r.path[i] && m !== r.solution[i]);

  // The biggest cell that fits; under 60 px on a phone, fewer columns at a time.
  const room = (boxW || 600) - 2 * SIDE;
  const below = r.flowers.some((f) => f.dir === S) ? SIDE + GAP : 0;
  const fitH = Math.floor(((boxH || 500) - below - GAP * r.rows) / r.rows);
  let cell = Math.min(84, Math.floor((room - GAP * r.cols) / r.cols), fitH);
  let shown = r.cols;
  if (cell < 60) {
    cell = Math.max(60, Math.min(84, fitH));
    shown = Math.max(3, Math.min(r.cols, Math.floor((room + GAP) / (cell + GAP))));
  }
  const start = Math.min(from, r.cols - shown);
  const cols = Array.from({ length: shown }, (_, k) => start + k);

  const tap = (i: number, info: SelectInfo) => {
    if (solved) return;
    const now = cells.map((m, k) => (k === i ? turn(m) : m));
    setCells(now);
    const done = watered(r, now);
    const wasRight = cells[i] === r.solution[i];
    const nowRight = now[i] === r.solution[i];
    if (r.path[i] && nowRight && !wasRight) {
      answer(ctx, { target: `pipe${i}`, actual: `pipe${i}`, correct: true, latencyMs: clock.ms(), info, quiet: !done });
      clock.reset();
      hint.reset();
    } else if (done) answer(ctx, { target: `pipe${i}`, actual: `pipe${i}`, correct: true, latencyMs: clock.ms(), info });
    else if (!r.path[i] || wasRight) {
      answer(ctx, { target: `pipe${wrongPiece}`, actual: `pipe${i}`, correct: false, latencyMs: clock.ms(), info });
      hint.miss();
    }
  };

  const flowerAt = (row: number, col: number, dir: number) => r.flowers.some((f) => f.r === row && f.c === col && f.dir === dir);
  const bloom = (row: number, col: number) => water.has(row * r.cols + col) && (cells[row * r.cols + col] & (flowerAt(row, col, E) ? E : S)) !== 0;
  return (
    <Frame
      prompt={t(r.flowers.length > 1 ? "act.skill.pipes.two" : "act.skill.pipes")}
      speakKey="pipes"
      done={solved ? 1 : 0}
      total={1}
      action={
        solved ? (
          <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />
        ) : (
          shown < r.cols && (
            <>
              <Target label={t("act.skill.pipes.left")} onSelect={() => setFrom(Math.max(0, start - (shown - 1)))} disabled={start === 0} className="fk-do2 grid place-items-center disabled:opacity-40">
                <ArrowLeft className="size-8" aria-hidden />
              </Target>
              <Target label={t("act.skill.pipes.right")} onSelect={() => setFrom(Math.min(r.cols - shown, start + shown - 1))} disabled={start + shown >= r.cols} className="fk-do2 grid place-items-center disabled:opacity-40">
                <ArrowRight className="size-8" aria-hidden />
              </Target>
            </>
          )
        )
      }
    >
      {/* On a very low screen the page scrolls a little: the board never lies over its own instruction. */}
      <div ref={attach} className="relative w-full max-w-4xl flex-1" style={{ minHeight: r.rows * (60 + GAP) + below }}>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="grid" style={{ gridTemplateColumns: `${SIDE}px repeat(${shown}, ${cell}px) ${SIDE}px`, gap: GAP }}>
            {Array.from({ length: r.rows }, (_, row) => [
              <span key={`s${row}`} className="grid place-items-center" aria-hidden>
                {row === r.source && start === 0 ? <TapArt /> : ""}
              </span>,
              ...cols.map((col) => {
                const i = row * r.cols + col;
                const rest = hint.fade && !solved && (!r.path[i] || cells[i] === r.solution[i]);
                return (
                  <Target
                    key={i}
                    label={t("act.skill.pipe", { n: i + 1 })}
                    onSelect={(info) => tap(i, info)}
                    disabled={solved || rest}
                    scanSkip={rest}
                    pulse={hint.show && !solved && i === wrongPiece}
                    className={`rounded-2xl bg-surface shadow-soft disabled:opacity-100 ${rest ? "opacity-40 disabled:opacity-40" : ""}`}
                    style={{ width: cell, height: cell, minWidth: 60, minHeight: 60 }}
                  >
                    <PipeArt mask={cells[i]} wet={water.has(i)} />
                  </Target>
                );
              }),
              <span key={`f${row}`} className="grid place-items-center text-3xl" aria-hidden>
                {start + shown === r.cols && flowerAt(row, r.cols - 1, E) ? <FlowerArt open={bloom(row, r.cols - 1)} /> : ""}
              </span>,
            ])}
            {r.flowers.some((f) => f.dir === S) && [
              <span key="bl" />,
              ...cols.map((col) => (
                <span key={`b${col}`} className="grid place-items-center text-3xl" style={{ height: SIDE }} aria-hidden>
                  {flowerAt(r.rows - 1, col, S) ? <FlowerArt open={bloom(r.rows - 1, col)} /> : ""}
                </span>
              )),
              <span key="br" />,
            ]}
          </div>
        </div>
      </div>
    </Frame>
  );
}

/** The water tap beside the board, its mouth towards the first pipe. */
const TapArt = () => (
  <svg viewBox="0 0 40 40" width="36" height="36" style={{ display: "block" }}>
    <g stroke="var(--pic-blue3)" strokeWidth="2.4" strokeLinejoin="round">
      <rect x="10" y="4" width="18" height="6" rx="3" fill="var(--pic-gold2)" stroke="var(--pic-gold3)" />
      <path d="M17 9h5v7h-5z" fill="var(--pic-blue2)" />
      <path d="M4 15h22a8 8 0 0 1 8 8v4h6v10H28v-9a3 3 0 0 0-3-3H4z" fill="var(--pic-blue2)" />
    </g>
    <path d="M8 19h16a5 5 0 0 1 5 3" fill="none" stroke="var(--pic-blue1)" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);
/** The flower the water runs to: closed and small, open once it has water. */
const FlowerArt = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 40 40" width="38" height="38" style={{ display: "block" }}>
    <path d="M20 40V22" stroke="var(--pic-leaf3)" strokeWidth="4" strokeLinecap="round" />
    <path d="M20 33C12 34 7 30 6 25C13 24 19 27 20 33ZM20 35C28 36 33 32 34 27C27 26 21 29 20 35Z" fill="var(--pic-leaf2)" stroke="var(--pic-leaf3)" strokeWidth="1.4" />
    {open ? (
      <g className="fk-pop" style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="20" cy="7" rx="6" ry="7.5" transform={`rotate(${a} 20 15)`} fill="var(--pic-pink2)" stroke="var(--pic-pink3)" strokeWidth="1.2" />
        ))}
        <circle cx="20" cy="15" r="5" fill="var(--pic-gold2)" stroke="var(--pic-gold3)" strokeWidth="1.2" />
      </g>
    ) : (
      <path d="M20 8C26 13 26 20 20 24C14 20 14 13 20 8Z" fill="var(--pic-pink1)" stroke="var(--pic-pink3)" strokeWidth="1.6" />
    )}
  </svg>
);

/** A pipe piece: arms from the middle to each open side; blue once water runs through it. */
function PipeArt({ mask, wet: isWet }: { mask: number; wet: boolean }) {
  const color = isWet ? WATER_COLOURS.wet : WATER_COLOURS.dry;
  const arms: [number, string][] = [
    [N, "M50 50V0"],
    [E, "M50 50H100"],
    [S, "M50 50V100"],
    [W, "M50 50H0"],
  ];
  return (
    <svg viewBox="0 0 100 100" className="fk-task-ring size-full" style={ringStyle(isWet ? "water-wet" : "water-dry")} aria-hidden>
      {arms.map(([d, path]) => (mask & d ? <path key={d} d={path} stroke={color} strokeWidth="26" strokeLinecap="butt" /> : null))}
      <circle cx="50" cy="50" r="13" fill={color} />
    </svg>
  );
}

// ---------------------------------------------------------------- logic_houses
export function LogicHousesPlayer({ rounds, onDone }: PlayerProps<"logic_houses">) {
  return <Houses r={rounds[0]} onDone={onDone} />;
}

/** The clues on top, the houses below; one question per house, left to right, from the animals still waiting. */
function Houses({ r, onDone }: { r: LogicHousesRound; onDone: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const [q, setQ] = useState(0);
  const n = r.solution.length;
  const waiting = r.animals.filter((a) => !r.solution.slice(0, q).includes(a));
  const stage = (
    <div className="flex w-full max-w-3xl flex-col items-center gap-2">
      <ul className="flex flex-wrap justify-center gap-1.5">
        {r.clues.map((c, k) => (
          <ClueChip key={k} c={c} />
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-1.5">
        {r.solution.map((a, h) => (
          <span key={h} className={`flex w-[60px] flex-col items-center rounded-2xl bg-surface pb-1 shadow-soft ${h === q ? "ring-4 ring-hill1" : ""}`}>
            <span className="text-3xl leading-tight" aria-hidden>
              🏠
            </span>
            <span className="text-sm font-extrabold text-ink">{h + 1}</span>
            <span className="grid h-9 place-items-center">{h < q && <ItemArt id={a} size={32} />}</span>
          </span>
        ))}
      </div>
    </div>
  );
  const spec: ChoiceSpec = { answer: r.solution[q], options: waiting, prompt: t("act.skill.houses.ask", { n: q + 1 }), size: denseSize(ctx, waiting.length, 100), stage };
  return <ChoiceEngine key={q} rounds={[spec]} offset={q} total={n - 1} onDone={() => (q + 2 < n ? setQ(q + 1) : onDone())} />;
}

/** A clue in pictures, read out by its label: 🐱→🏠3 · 🐱🐶 (just right) · 🐱 … 🐶 (somewhere left) · 🐱↔🐶. */
function ClueChip({ c }: { c: Clue }) {
  const ctx = usePlay();
  const t = useActT();
  const name = (id: string) => itemLabel(id, ctx.learnLang, t);
  const label =
    c.t === "at" ? t("skill.clue.at", { a: name(c.a), n: c.h + 1 }) : t(`skill.clue.${c.t}`, { a: name(c.a), b: name(c.b) });
  const pic = (id: string) => <ItemArt id={id} size={30} />;
  return (
    <li className="flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-xl font-extrabold text-ink shadow-soft" aria-label={label}>
      {c.t === "at" ? (
        <>
          {pic(c.a)}
          <span aria-hidden>→ 🏠{c.h + 1}</span>
        </>
      ) : c.t === "before" ? (
        <span className="flex items-center rounded-xl border-2 border-hill1 px-1" aria-hidden>
          {pic(c.a)}
          {pic(c.b)}
        </span>
      ) : (
        <>
          {pic(c.a)}
          <span aria-hidden>{c.t === "left" ? "…" : "↔"}</span>
          {pic(c.b)}
        </>
      )}
    </li>
  );
}

// ---------------------------------------------------------------- shadow_match
export function ShadowMatchPlayer({ rounds, onDone }: PlayerProps<"shadow_match">) {
  const ctx = usePlay();
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({ answer: r.answer, options: r.options, prompt: t("act.skill.shadow"), size: denseSize(ctx, r.options.length, 120), stage: <PromptCard id={r.shadow} size={`min(${sizeFor(ctx, 150)}px, 18dvh)`} /> })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}
