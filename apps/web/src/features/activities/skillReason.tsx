"use client";

import { ArrowLeft, ArrowLeftRight, ArrowRight } from "lucide-react";
import { useState } from "react";
import { ItemArt, itemLabel } from "@/components/ItemArt";
import { usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { CIRCLE, E, pipesOn, S, turns, watered, wet, type BalanceRound, type Clue, type LogicHousesRound, type NextPatternRound, type PipesRound } from "@/lib/games/reasoning";
import { ChoiceEngine, PromptCard, useSolved, type ChoiceSpec } from "./choice";
import { HOUSE, HouseArt, HouseSign, PipeArt, SCALES, ScalesArt, TapArt, WaterFlower } from "./drawings";
import { ActionButton, answer, Frame, useActT, useClock, useHint } from "./kit";
import { bestGrid, LEAST, RoomSize, useBox, useRoom, type Box } from "./room";
import { Series, type PlayerProps } from "./skillKit";
import { Gap } from "./things";

// Players of the new Reasoning games (games spec 8 Nov 2026, §6.4).

// ---------------------------------------------------------------- next_pattern
export function NextPatternPlayer({ rounds, onDone }: PlayerProps<"next_pattern">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({ answer: r.answer, options: r.options, prompt: t(r.mode === "grid" ? "act.skill.next.grid" : "act.skill.next"), stage: <Pattern r={r} />, share: r.mode === "grid" ? 0.56 : 0.34 })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** The shapes in a row on their string, the next place empty; or the grid with its last cell empty. */
function Pattern({ r }: { r: NextPatternRound }) {
  const { w, h } = useRoom();
  const solved = useSolved();
  const grid = r.mode === "grid";
  const cols = grid ? r.size! : r.seq.length + 1;
  const rows = grid ? cols : 1;
  const gap = cols > 7 ? 4 : 8;
  const pad = grid ? 10 : 14;
  const cell = Math.floor(Math.min(grid ? 116 : 104, (w - 2 * pad - (cols - 1) * gap) / cols, (h - 2 * pad - (rows - 1) * gap) / rows));
  const empty = cols * rows - 1;
  const art = (id: string) => <ItemArt id={id} size={Math.round(cell * (grid ? 0.78 : 0.94))} />;
  return (
    <div className="fk-tray relative grid" style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gap, padding: pad }}>
      {!grid && <span className="fk-string" aria-hidden />}
      {r.seq.slice(0, empty).map((id, k) => (
        <span key={k} className={`relative grid place-items-center ${grid ? "fk-cell" : ""}`} style={{ width: cell, height: cell }}>
          {art(id)}
        </span>
      ))}
      <Gap size={cell}>{solved && <ItemArt id={r.answer} size={Math.round(cell * 0.72)} />}</Gap>
    </div>
  );
}

// ---------------------------------------------------------------- balance
export function BalancePlayer({ rounds, onDone }: PlayerProps<"balance">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => {
      const many = r.options.length > 2;
      const key = r.ask === "count" ? "act.skill.balance.count" : r.ask === "heavy" ? (many ? "act.skill.balance.heaviest" : "act.skill.balance.heavy") : many ? "act.skill.balance.lightest" : "act.skill.balance.light";
      return { answer: r.answer, options: r.options, prompt: t(key), stage: <Scales r={r} />, share: 0.56 };
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** Every pair of scales, as big as the room allows; how many circles weigh the same is asked on the last one. */
function Scales({ r }: { r: BalanceRound }) {
  const { w, h } = useRoom();
  const count = r.ask === "count";
  const { size } = bestGrid(r.scales.length + (count ? 1 : 0), w, h, 330, { gap: 18, ratio: SCALES });
  const u = size / 240;
  // Four things lie two by two.
  const lying = (ids: string[]) => ids.map((id, k) => <ItemArt key={k} id={id} size={Math.round([52, 38, 27, 31][ids.length - 1] * u)} />);
  return (
    <div className="flex flex-wrap items-end justify-center" style={{ gap: 18, maxWidth: w }}>
      {r.scales.map((s, k) => (
        <ScalesArt key={k} w={size} tilt={s.tilt} left={lying(s.left)} right={lying(s.right)} />
      ))}
      {count && (
        <ScalesArt
          w={size}
          tilt={0}
          left={lying(r.asked!)}
          right={
            <span className="flex items-center font-extrabold leading-none text-ink" style={{ fontSize: 34 * u, gap: 3 * u }}>
              <ItemArt id={CIRCLE} size={Math.round(30 * u)} />×?
            </span>
          }
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- pipes
export function PipesPlayer({ rounds, onDone }: PlayerProps<"pipes">) {
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <PipesBoard key={i} r={r} next={next} last={last} />} />;
}

const GAP = 2; // between the tiles
const PAD = 8; // the edge of the bed round them
/** The place beside the bed for the tap and a flower (and under it, for a flower there). */
const sideOf = (cell: number) => Math.max(40, Math.round(cell * 0.6));
const underOf = (cell: number) => Math.max(34, Math.round(cell * 0.56));
/** A board of so many rows or columns with tiles of `cell` px: how high, how wide. */
const highOf = (rows: number, cell: number, under: boolean) => PAD + rows * (cell + GAP) - GAP + (under ? underOf(cell) : PAD);
const wideOf = (cols: number, cell: number) => 2 * sideOf(cell) + cols * (cell + GAP) - GAP;
/**
 * B251: the board for this room. One that is too high for a low, wide window has fewer rows and more columns there, with
 * about as many pieces. (On a phone held sideways that would be a much smaller board: it stays, and the page scrolls.)
 */
export function boardFor(r: PipesRound, { w, h }: Box): PipesRound {
  const under = r.flowers.length > 1;
  if (highOf(r.rows, LEAST, under) <= h) return r;
  const rows = Math.floor((h - highOf(0, LEAST, under)) / (LEAST + GAP));
  const cols = Math.min(Math.round((r.cols * r.rows) / rows), Math.floor((w - wideOf(0, LEAST)) / (LEAST + GAP)));
  return rows > 2 && cols * rows > 0.8 * r.cols * r.rows ? pipesOn(r, cols, rows) : r;
}
/**
 * Turn pieces until water runs from the tap to every flower. A tap (or a switch select) turns a piece a quarter.
 * Turning a piece of the made path the right way is a step forward; turning a spare piece, or one that was already
 * right, is a wrong turn: after 2 a wrong piece pulses, after 4 the pieces that need no turn fade. On a phone a big
 * board shows some columns at a time, with "Look left / right" (no scrolling).
 */
function PipesBoard({ r: given, next, last }: { r: PipesRound; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const [room, setRoom] = useState<Box>({ w: 0, h: 0 });
  // The board is chosen when the room is known, and then stays, also when the screen is turned.
  const [board, setBoard] = useState<PipesRound>();
  if (room.w && !board) setBoard(boardFor(given, room));
  const r = board ?? given;
  /** The quarter turns the child has made with each piece. */
  const [turned, setTurned] = useState<Record<number, number>>({});
  const spins = r.start.map((_, i) => turned[i] ?? 0);
  const [from, setFrom] = useState(0);
  const cells = r.start.map((m, i) => turns(m, spins[i] % 4));
  const solved = watered(r, cells);
  const water = wet(r, cells);
  const wrongPiece = cells.findIndex((m, i) => r.path[i] && m !== r.solution[i]);
  const under = r.flowers.some((f) => f.dir === S);

  // The biggest tiles that fit; under 60 px on a phone, fewer columns at a time.
  const biggest = (cols: number) => {
    let c = 110;
    while (c > LEAST && (highOf(r.rows, c, under) > room.h || wideOf(cols, c) > room.w)) c--;
    return c;
  };
  const all = biggest(r.cols);
  const whole = wideOf(r.cols, all) <= room.w;
  const cell = whole ? all : biggest(4);
  const shown = whole ? r.cols : wideOf(4, cell) <= room.w ? 4 : 3;
  const start = Math.min(from, r.cols - shown);
  const side = sideOf(cell);
  const x = (col: number) => side + (col - start) * (cell + GAP);
  const y = (row: number) => PAD + row * (cell + GAP);
  const seen = (col: number) => col >= start && col < start + shown;

  const tap = (i: number, info: SelectInfo) => {
    if (solved) return;
    const now = cells.map((m, k) => (k === i ? turns(m, 1) : m));
    setTurned({ ...turned, [i]: spins[i] + 1 });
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

  return (
    <Frame
      prompt={t(r.flowers.length > 1 ? "act.skill.pipes.two" : "act.skill.pipes")}
      speakKey="pipes"
      done={solved ? 1 : 0}
      total={1}
      fit={[highOf(given.rows, LEAST, given.flowers.length > 1), highOf(Math.min(given.rows, 3), LEAST, given.flowers.length > 1)]}
      action={
        solved ? (
          <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />
        ) : (
          !whole && (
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
      <RoomSize set={setRoom} />
      <div className="relative" style={{ width: wideOf(shown, cell), height: highOf(r.rows, cell, under) }}>
        <span className="fk-bed absolute" style={{ left: side - PAD, top: 0, width: shown * (cell + GAP) - GAP + 2 * PAD, height: r.rows * (cell + GAP) - GAP + 2 * PAD }} aria-hidden />
        {start === 0 && (
          <span className="absolute" style={{ left: 0, top: y(r.source) }}>
            <TapArt side={side} cell={cell} />
          </span>
        )}
        {cells.map((m, i) => {
          const [row, col] = [Math.floor(i / r.cols), i % r.cols];
          if (!seen(col)) return null;
          const rest = hint.fade && !solved && (!r.path[i] || m === r.solution[i]);
          return (
            <Target
              key={i}
              label={t("act.skill.pipe", { n: i + 1 })}
              onSelect={(info) => tap(i, info)}
              disabled={solved || rest}
              scanSkip={rest}
              pulse={hint.show && !solved && i === wrongPiece}
              className={`fk-cell absolute overflow-hidden ${rest ? "opacity-40" : ""}`}
              style={{ left: x(col), top: y(row), width: cell, height: cell, minWidth: LEAST, minHeight: LEAST }}
            >
              <PipeArt mask={r.start[i]} spun={spins[i]} wet={water.has(i)} inlet={water.get(i)} />
            </Target>
          );
        })}
        {r.flowers.map((f) => {
          const i = f.r * r.cols + f.c;
          const below = f.dir === S;
          return (
            seen(f.c) && (
              <span key={i} className="absolute" style={{ left: below ? x(f.c) : x(f.c) + cell, top: below ? y(f.r) + cell : y(f.r) }}>
                <WaterFlower side={below ? underOf(cell) : side} cell={cell} below={below} wet={water.has(i) && (cells[i] & (below ? S : E)) !== 0} />
              </span>
            )
          );
        })}
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- logic_houses
export function LogicHousesPlayer({ rounds, onDone }: PlayerProps<"logic_houses">) {
  return <Houses r={rounds[0]} onDone={onDone} />;
}

/** The clues on top, the houses below; one question per house, left to right, from the animals still waiting. */
function Houses({ r, onDone }: { r: LogicHousesRound; onDone: () => void }) {
  const t = useActT();
  const [q, setQ] = useState(0);
  const n = r.solution.length;
  const waiting = r.animals.filter((a) => !r.solution.slice(0, q).includes(a));
  const spec: ChoiceSpec = { answer: r.solution[q], options: waiting, prompt: t("act.skill.houses.ask", { n: q + 1 }), stage: <Street r={r} q={q} />, share: 0.62, least: 150 };
  return <ChoiceEngine key={q} rounds={[spec]} offset={q} total={n - 1} onDone={() => (q + 2 < n ? setQ(q + 1) : onDone())} />;
}

/** The street: an animal looks out of its window as soon as the child has found it (the last one with the one before). */
function Street({ r, q }: { r: LogicHousesRound; q: number }) {
  const { w, h } = useRoom();
  const solved = useSolved();
  const [cluesRef, clues] = useBox<HTMLUListElement>();
  const n = r.solution.length;
  const known = !solved ? q : q + 2 >= n ? n : q + 1;
  // A few clues, and room for them: bigger ones. Many in a narrow place (a phone held sideways): two in each row.
  const clue = h < 230 || (w < 290 && r.clues.length > 3) ? 36 : w > 500 && h > 280 && r.clues.length < 4 ? 64 : 46;
  const house = Math.floor(Math.max(44, Math.min(170, (w - 28 - (n - 1) * 8) / n, (h - clues.h - 26) / HOUSE)));
  return (
    <div className="flex flex-col items-center gap-3.5">
      <ul ref={cluesRef} className="flex max-w-3xl flex-wrap justify-center gap-2">
        {r.clues.map((c, k) => (
          <ClueChip key={k} c={c} s={clue} />
        ))}
      </ul>
      <div className="relative flex items-end gap-2">
        <span className="fk-road" aria-hidden />
        {r.solution.map((a, k) => (
          <HouseArt key={k} w={house} n={k + 1} now={k === q && !solved}>
            {k < known ? (
              <span className="fk-pop">
                <ItemArt id={a} size={Math.round(house * 0.38)} />
              </span>
            ) : (
              k === q && "?"
            )}
          </HouseArt>
        ))}
      </div>
    </div>
  );
}

/**
 * A clue in pictures, read out by its label. The cat lives in house 3: the cat, an arrow, the house. The dog lives just
 * right of the cat: their two windows side by side. Somewhere right of it: dots between them. Next door: two arrows.
 */
function ClueChip({ c, s }: { c: Clue; s: number }) {
  const ctx = usePlay();
  const t = useActT();
  const name = (id: string) => itemLabel(id, ctx.learnLang, t);
  const label = c.t === "at" ? t("skill.clue.at", { a: name(c.a), n: c.h + 1 }) : t(`skill.clue.${c.t}`, { a: name(c.a), b: name(c.b) });
  const home = (id: string) => (
    <span className="fk-window grid shrink-0 place-items-center" style={{ width: s, height: s }}>
      <ItemArt id={id} size={Math.round(s * 0.78)} />
    </span>
  );
  const sign = "shrink-0 text-primary";
  return (
    <li className="fk-plate flex items-center p-1.5" style={{ gap: c.t === "before" ? 2 : 6 }} aria-label={label}>
      {home(c.a)}
      {c.t === "at" && <ArrowRight className={sign} size={s * 0.52} strokeWidth={3} aria-hidden />}
      {c.t === "next" && <ArrowLeftRight className={sign} size={s * 0.52} strokeWidth={3} aria-hidden />}
      {c.t === "left" && (
        <svg viewBox="0 0 26 8" width={s * 0.56} height={s * 0.17} className={sign} fill="currentColor" aria-hidden>
          <circle cx="4" cy="4" r="3.2" />
          <circle cx="13" cy="4" r="3.2" />
          <circle cx="22" cy="4" r="3.2" />
        </svg>
      )}
      {c.t === "at" ? <HouseSign size={s} n={c.h + 1} /> : home(c.b)}
    </li>
  );
}

// ---------------------------------------------------------------- shadow_match
export function ShadowMatchPlayer({ rounds, onDone }: PlayerProps<"shadow_match">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({ answer: r.answer, options: r.options, prompt: t("act.skill.shadow"), stage: <PromptCard id={r.shadow} /> })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}
