"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { itemName, loadColoring, loadTrace, PALETTE, pathD, traceItems, type ColoringItem, type Pt, type TraceItem } from "@/content/drawing";
import { ringStyle } from "@/content/taskColors";
import { vocab } from "@/content/vocab";
import { markAccept, usePlay } from "@/features/play/context";
import { pressDecision } from "@/lib/adaptive";
import { route } from "@/lib/games/maze";
import { Target, type SelectInfo } from "@/features/play/Target";
import { CloudySoft } from "@/components/CloudySoft";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Sparkles, Undo2 } from "lucide-react";
import { ActionButton, answer, Frame, sizeFor, useActT, useClock } from "./kit";
import type { EngineProps } from "./registry";
import { bestGrid, Cards, Filled } from "./room";

// Drawing engines (PRD §9.7): trace, connect-the-dots, coloring, maze, finger paint. Same rule as every
// child activity: tapping always works — tracing/drawing with a finger is optional, never required —
// and nothing a child draws is ever "wrong". Content is the Flutter app's (src/content/drawing.ts).

const INK = "var(--ink)";

function useLoaded<T>(load: () => Promise<T>): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let live = true;
    void load().then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [load]);
  return data;
}

function Loading() {
  return <div className="grid min-h-60 flex-1 place-items-center" role="status" aria-busy="true"><span className="size-10 animate-spin rounded-full border-4 border-tint border-t-hill1" /></div>;
}

// ------------------------------------------------------------------ trace + connect-the-dots

export function Trace({ activity, onDone }: EngineProps<"trace">) {
  const ctx = usePlay();
  const data = useLoaded(loadTrace);
  const [i, setI] = useState(0);
  if (!data) return <Loading />;
  const items = traceItems(data, activity.set, ctx.learnLang, activity.items[ctx.learnLang]);
  const last = i + 1 >= items.length;
  return <DotRound key={i} mode="trace" item={items[i]} index={i} total={items.length} last={last} next={() => (last ? onDone() : setI(i + 1))} />;
}

export function Dots({ activity, onDone }: EngineProps<"dots">) {
  const data = useLoaded(loadTrace);
  const [i, setI] = useState(0);
  if (!data) return <Loading />;
  const items = activity.items.map((id) => data.objects.find((o) => o.id === id)).filter((o): o is TraceItem => !!o);
  const last = i + 1 >= items.length;
  return <DotRound key={i} mode="dots" item={items[i]} index={i} total={items.length} last={last} next={() => (last ? onDone() : setI(i + 1))} />;
}

const S = 1000; // viewBox of the square 0–1 canvas

function DotRound({ mode, item, index, total, last, next }: { mode: "trace" | "dots"; item: TraceItem; index: number; total: number; last: boolean; next: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const box = useRef<HTMLDivElement>(null);
  const lastTrace = useRef(0);
  const [reached, setReached] = useState(0); // dot 0 is the start
  const pts = item.dots.map(([x, y]) => [x * S, y * S] as Pt);
  const solved = reached >= pts.length - 1;
  const name = itemName(item, ctx.learnLang);

  const advance = (info: SelectInfo) => {
    if (solved) return;
    const finishing = reached + 2 >= pts.length;
    answer(ctx, { target: `dot${reached + 1}`, actual: `dot${reached + 1}`, correct: finishing || undefined, latencyMs: clock.ms(), info, quiet: !finishing });
    clock.reset();
    setReached(reached + 1);
    if (finishing && mode === "dots") ctx.say(name, ctx.learnLang); // the picture appears: say what it is
  };

  // Optional tracing: reaching the next dot within the adaptive tolerance counts as a step.
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (solved || !box.current || (e.pointerType !== "touch" && e.buttons !== 1)) return;
    const r = box.current.getBoundingClientRect();
    const [x, y] = pts[reached + 1];
    const dist = Math.hypot(e.clientX - (r.left + (x / S) * r.width), e.clientY - (r.top + (y / S) * r.height));
    if (e.timeStamp - lastTrace.current > 150) {
      lastTrace.current = e.timeStamp;
      ctx.emit({ type: "trace_point", levelId: ctx.levelId, activityId: ctx.activityId, offsetRatio: Math.round((dist / r.width) * 100) / 100, pointerType: e.pointerType as "touch" | "pen" | "mouse" });
    }
    if (dist <= ctx.profile.traceTolerance) advance({ pointerType: e.pointerType as "touch" | "pen" | "mouse" });
  };

  const done = `M${pts.slice(0, reached + 1).map(([x, y]) => `${x} ${y}`).join(" L")}`;
  // The picture of the dots is whole once it is done; a letter keeps the open ends of its strokes.
  const ghost = item.ghost.map((g) => pathD(g, mode === "dots", false, S));
  const prompt = mode === "trace" ? t("act.trace", { x: name }) : t("act.dots");
  return (
    <Frame
      prompt={prompt}
      speak={mode === "trace" ? [[t("act.trace", { x: "" }), "ui"], [name, "learn"]] : undefined}
      speakKey={`${mode}${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[290, 220]}
    >
      <Filled>
        {({ w, h }) => {
          // A sheet of paper as big as the room. The drawing keeps a small margin, so a dot at its edge is whole.
          const side = Math.min(w, h, 640);
          const size = Math.max(76, Math.min(sizeFor(ctx, 100), Math.round(side * 0.18)));
          const dot = Math.max(36, Math.round(size * 0.52));
          return (
            <div onPointerMove={onMove} className="fk-show" style={{ width: side, height: side, padding: Math.round(size * 0.24), touchAction: "none" }}>
              <div ref={box} className="relative size-full">
                <svg viewBox={`0 0 ${S} ${S}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
                  {(mode === "trace" || solved) &&
                    ghost.map((d, k) => (
                      <path
                        key={k}
                        d={d}
                        className={solved ? "fk-pop" : ""}
                        style={{ transformOrigin: "50% 50%" }}
                        fill={solved && mode === "dots" ? "var(--accentSoft)" : "none"}
                        stroke={solved ? "var(--accent)" : "var(--line)"}
                        strokeWidth={solved && mode === "dots" ? 40 : 84}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  {mode === "trace" && !solved && ghost.map((d, k) => <path key={`c${k}`} d={d} fill="none" stroke="var(--muted)" strokeWidth="7" strokeDasharray="2 30" strokeLinecap="round" />)}
                  {reached > 0 && !solved && <path d={done} fill="none" stroke="var(--accent)" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />}
                </svg>
                {!solved &&
                  pts.map(([x, y], k) => {
                    const isNext = k === reached + 1;
                    const style = { left: `${(x / S) * 100}%`, top: `${(y / S) * 100}%` };
                    const art = (
                      <span
                        className={`grid place-items-center rounded-full font-extrabold leading-none shadow-soft ${k > reached + 1 && mode === "dots" ? "border-[3px] border-edge" : "border-4 border-surface"} ${k <= reached ? "bg-btn text-btn-text" : isNext ? "bg-hill2 text-ink" : "bg-tint text-ink"}`}
                        style={{ width: dot, height: dot, fontSize: dot * 0.46 }}
                      >
                        {mode === "dots" ? k + 1 : ""}
                      </span>
                    );
                    // Repeated waypoints (a stroke that returns) are drawn once, by the next one to reach.
                    if (k > reached + 1 && pts.slice(reached + 1, k).some(([a, b]) => a === x && b === y)) return null;
                    return isNext ? (
                      <Target key={k} label={t("act.dot", { n: k + 1 })} onSelect={advance} pulse className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full" style={{ ...style, width: size, height: size }}>
                        {art}
                      </Target>
                    ) : (
                      <span key={k} className="absolute -translate-x-1/2 -translate-y-1/2" style={style} aria-hidden>
                        {art}
                      </span>
                    );
                  })}
                {solved && mode === "dots" && (
                  <p className="absolute inset-0 grid place-items-center text-center font-extrabold text-ink" style={{ fontSize: Math.max(20, side * 0.07) }}>
                    {name}
                  </p>
                )}
              </div>
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}

// ------------------------------------------------------------------ painting (coloring + finger paint)

type Stroke = { color: string; width: number; pts: Pt[] }; // pts in 0–1 of the board

/** A paint layer the child draws on with a finger/mouse, or taps to drop a blob. Strokes are kept so the
 *  canvas redraws crisply on resize and "undo" works. */
function usePaint() {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  return {
    strokes,
    add: (s: Stroke) => setStrokes((xs) => [...xs, s]),
    extend: (p: Pt) => setStrokes((xs) => (xs.length ? [...xs.slice(0, -1), { ...xs[xs.length - 1], pts: [...xs[xs.length - 1].pts, p] }] : xs)),
    undo: () => setStrokes((xs) => xs.slice(0, -1)),
  };
}

function PaintLayer({ strokes, color, width, onStart, onExtend }: { strokes: Stroke[]; color: string; width: number; onStart: (s: Stroke) => void; onExtend: (p: Pt) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !box.w) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(box.w * dpr);
    c.height = Math.round(box.h * dpr);
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, box.w, box.h);
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const s of strokes) {
      g.strokeStyle = g.fillStyle = s.color;
      g.lineWidth = s.width;
      const [x0, y0] = s.pts[0];
      if (s.pts.length === 1) {
        g.beginPath();
        g.arc(x0 * box.w, y0 * box.h, s.width * 1.6, 0, Math.PI * 2);
        g.fill();
        continue;
      }
      g.beginPath();
      g.moveTo(x0 * box.w, y0 * box.h);
      for (const [x, y] of s.pts.slice(1)) g.lineTo(x * box.w, y * box.h);
      g.stroke();
    }
  }, [strokes, box]);

  const at = (e: RPointerEvent): Pt => {
    const r = wrap.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  return (
    <div
      ref={wrap}
      className="absolute inset-0"
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        drawing.current = true;
        onStart({ color, width, pts: [at(e)] }); // a tap alone leaves a round blob
      }}
      onPointerMove={(e) => drawing.current && onExtend(at(e))}
      onPointerUp={() => (drawing.current = false)}
      onPointerCancel={() => (drawing.current = false)}
    >
      <canvas ref={canvas} className="size-full" aria-hidden />
    </div>
  );
}

/** A pot of paint, or a tool beside the pots: round, a little smaller than the place to press. */
function Pot({ label, size, onSelect, selected, disabled, paint, children }: { label: string; size: number; onSelect: () => void; selected?: boolean; disabled?: boolean; /** Its colour (taskColors.ts PEN_COLOURS). */ paint?: { hex: string; id: string }; children?: ReactNode }) {
  return (
    <Target label={label} onSelect={onSelect} selected={selected} disabled={disabled} className="fk-bare grid place-items-center disabled:opacity-40" style={{ width: size, height: size }}>
      <span
        className={`grid place-items-center rounded-full text-ink ${paint ? "fk-task-ring" : "fk-show"}`}
        style={{
          width: "82%",
          height: "82%",
          ...(paint && {
            ...ringStyle(`pen-${paint.id.slice(2)}`),
            background: `radial-gradient(circle at 33% 27%, rgba(var(--shine), .62) 0 9%, transparent 32%), ${paint.hex}`,
            boxShadow: selected ? "0 0 0 3px var(--paperSolid), 0 0 0 7px var(--ink)" : "0 0 0 3px var(--paperSolid), 0 5px 10px rgba(var(--shadow), .2)",
          }),
        }}
      >
        {children}
      </span>
    </Target>
  );
}

/** Painting board + palette + undo / "paint for me" (for switch users) + done after a few marks. */
function PaintBoard({ aspect, art, prompt, speak, speakKey, onFinish }: { aspect: number; art?: ReactNode; prompt: string; speak?: [string, "learn" | "ui"][]; speakKey: string; onFinish: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const paint = usePaint();
  const [color, setColor] = useState(PALETTE[0].hex);
  const width = Math.round(22 * ctx.profile.targetScale); // Flutter's pen width, scaled by the profile
  const enough = paint.strokes.length >= 3;
  const forMe = () => {
    for (let k = 0; k < 5; k++) paint.add({ color, width, pts: [[0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6]] });
  };
  return (
    <Frame
      prompt={prompt}
      speak={speak}
      speakKey={speakKey}
      done={0}
      total={1}
      action={
        enough && (
          <ActionButton
            label={t("act.done")}
            pulse
            onSelect={() => {
              answer(ctx, { target: "artwork", actual: "artwork", correct: true, latencyMs: clock.ms() });
              onFinish();
            }}
          />
        )
      }
      fit={[300, 230]}
      wide
    >
      <Filled>
        {({ w, h }) => {
          // The pots (and the two tools) stand beside the sheet where the room is wide, else under it.
          const beside = w > h * 1.2;
          const n = PALETTE.length + 2;
          const gap = beside ? 8 : 2;
          const { cols, size } = bestGrid(n, beside ? Math.max(200, Math.min(w * 0.36, 310)) : w, beside ? h : h * 0.4, 92 * ctx.profile.targetScale, { gap, near: 1 });
          const rows = Math.ceil(n / cols);
          const pots = { w: cols * size + (cols - 1) * gap, h: rows * size + (rows - 1) * gap };
          const most = beside ? { w: w - pots.w - 28, h } : { w, h: Math.max(150, h - pots.h - 14) };
          const wide = Math.floor(Math.min(most.w, most.h * aspect, 820));
          return (
            <div className={`flex items-center ${beside ? "gap-7" : "flex-col gap-3.5"}`}>
              <div className="fk-show relative shrink-0 overflow-hidden" style={{ width: wide, height: Math.round(wide / aspect) }}>
                <PaintLayer strokes={paint.strokes} color={color} width={width} onStart={paint.add} onExtend={paint.extend} />
                {art && <div className="pointer-events-none absolute inset-0">{art}</div>}
              </div>
              <div className="flex shrink-0 flex-wrap justify-center" role="group" style={{ gap, width: pots.w }}>
                {PALETTE.map((p) => (
                  <Pot key={p.id} label={vocab(p.id).word[ctx.uiLang]} size={size} onSelect={() => setColor(p.hex)} selected={color === p.hex} paint={p} />
                ))}
                <Pot label={t("act.paint_for_me")} size={size} onSelect={forMe}>
                  <Sparkles style={{ width: size * 0.4, height: size * 0.4 }} strokeWidth={2.4} aria-hidden />
                </Pot>
                <Pot label={t("act.undo")} size={size} onSelect={paint.undo} disabled={!paint.strokes.length}>
                  <Undo2 style={{ width: size * 0.4, height: size * 0.4 }} strokeWidth={2.6} aria-hidden />
                </Pot>
              </div>
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}

/** Line art of a coloring picture as SVG (Flutter's paint models: ring, fill, fill with holes, stroke). */
export function ColoringArt({ item }: { item: ColoringItem }) {
  if (item.outline) {
    return (
      <svg viewBox={`0 0 ${S} ${S}`} className="size-full" aria-hidden>
        {item.outline.map((o, k) => (
          <path key={k} d={pathD(o, true, false, S)} fill="none" stroke={INK} strokeWidth="10" strokeLinejoin="round" />
        ))}
      </svg>
    );
  }
  const [w, h] = item.size!;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="size-full" aria-hidden>
      {item.elements!.map((el, k) => {
        const smooth = el.smooth !== false;
        const d = pathD(el.points, el.closed, smooth);
        if (el.model === "stroke") return <path key={k} d={d} fill="none" stroke={INK} strokeWidth={el.width} strokeLinecap="round" strokeLinejoin="round" />;
        if (el.model === "ring") return <path key={k} d={`${d}${pathD(el.inner ?? [], true, smooth)}`} fill={INK} fillRule="evenodd" />;
        if (el.model === "fillWithHoles")
          return (
            <g key={k}>
              <path d={d} fill={INK} />
              {(el.holes ?? []).map((hole, j) => (
                <path key={j} d={pathD(hole, true, smooth)} fill="var(--paperSolid)" />
              ))}
            </g>
          );
        return <path key={k} d={d} fill={INK} />;
      })}
    </svg>
  );
}

export function Color({ activity, onDone }: EngineProps<"color">) {
  const ctx = usePlay();
  const t = useActT();
  const data = useLoaded(loadColoring);
  const [chosen, setChosen] = useState<ColoringItem | null>(null);
  if (!data) return <Loading />;
  const items = data[activity.set];
  if (!chosen) {
    // Like the Flutter coloring book: the child picks the picture first.
    return (
      <Frame prompt={t("act.color_pick")} speakKey="pick" done={0} total={1} fit={[230, 160]}>
        <Cards ids={items.map((it) => it.id)} max={Math.round(250 * ctx.profile.targetScale)} gap={12 + ctx.profile.spacing}>
          {(id, size, k) => (
            <Target label={items[k].names[ctx.learnLang]} onSelect={() => setChosen(items[k])} className="fk-opt grid place-items-center" style={{ width: size, height: size }}>
              <span className="block" style={{ width: size * 0.78, height: size * 0.78 }}>
                <ColoringArt item={items[k]} />
              </span>
            </Target>
          )}
        </Cards>
      </Frame>
    );
  }
  const name = chosen.names[ctx.learnLang];
  const [w, h] = chosen.size ?? [1, 1];
  return (
    <PaintBoard
      aspect={w / h}
      art={<ColoringArt item={chosen} />}
      prompt={t("act.color", { x: name })}
      speak={[[t("act.color", { x: "" }), "ui"], [name, "learn"]]}
      speakKey={`color-${chosen.id}`}
      onFinish={onDone}
    />
  );
}

export function Paint({ onDone }: EngineProps<"paint">) {
  const t = useActT();
  return <PaintBoard aspect={4 / 3} prompt={t("act.paint")} speakKey="paint" onFinish={onDone} />;
}

// ------------------------------------------------------------------ maze

type Cell = number; // r * n + c

/** Deterministic perfect maze (randomized depth-first search): every cell reachable, one way through. */
export function makeMaze(n: number, seed: number): Set<string> {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const open = new Set<string>();
  const seen = new Set<Cell>([0]);
  const stack: Cell[] = [0];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const next = neighbors(n, cur).filter((x) => !seen.has(x));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const pick = next[Math.floor(rnd() * next.length)];
    open.add(edge(cur, pick));
    seen.add(pick);
    stack.push(pick);
  }
  return open;
}

const edge = (a: Cell, b: Cell) => (a < b ? `${a}-${b}` : `${b}-${a}`);
function neighbors(n: number, c: Cell): Cell[] {
  const r = Math.floor(c / n);
  const k = c % n;
  return [r > 0 ? c - n : -1, r < n - 1 ? c + n : -1, k > 0 ? c - 1 : -1, k < n - 1 ? c + 1 : -1].filter((x) => x >= 0);
}

/** Cells on the way from `from` to the goal (for the hint and for telemetry). */
export function solve(n: number, open: Set<string>, from: Cell): Cell[] {
  const goal = n * n - 1;
  const prev = new Map<Cell, Cell>([[from, from]]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift()!;
    if (c === goal) break;
    for (const x of neighbors(n, c))
      if (open.has(edge(c, x)) && !prev.has(x)) {
        prev.set(x, c);
        queue.push(x);
      }
  }
  const way: Cell[] = [];
  for (let c = goal; c !== from; c = prev.get(c)!) way.unshift(c);
  return way;
}

const seedOf = (s: string) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

export function Maze({ activity, onDone }: EngineProps<"maze">) {
  const [i, setI] = useState(0);
  const [salt] = useState(() => Math.floor(Math.random() * 1e6)); // a new maze each visit
  const last = i + 1 >= activity.rounds;
  return <MazeRound key={i} n={activity.size} seed={seedOf(`${activity.id}:${i}:${salt}`)} index={i} total={activity.rounds} last={last} next={() => (last ? onDone() : setI(i + 1))} />;
}

/**
 * One maze, a garden with hedges as big as the room. Skill games pass their own (`walls`: the open edges), maybe with a
 * key and a locked door on the way.
 */
export function MazeRound({
  n,
  seed = 0,
  index,
  total,
  last,
  next,
  walls,
  keyCell,
  door,
}: {
  n: number;
  seed?: number;
  index: number;
  total: number;
  last: boolean;
  next: () => void;
  walls?: string[];
  keyCell?: number;
  door?: string;
}) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const open = useMemo(() => (walls ? new Set(walls) : makeMaze(n, seed)), [n, seed, walls]);
  const [at, setAt] = useState<Cell>(0);
  const [hasKey, setHasKey] = useState(keyCell === undefined);
  const goal = n * n - 1;
  const solved = at === goal;
  const pass = (a: Cell, b: Cell) => open.has(edge(a, b)) && (hasKey || edge(a, b) !== door);
  // The hint shows the way to the key first, then to the star.
  const way = hasKey ? solve(n, open, at) : (route(n, open, at, keyCell!, door) ?? []);
  // B154 (Update 6): every maze moves the cloud with the up / down / left / right pad (it was only from 6×6; smaller
  // mazes had arrows to tap in the next cells, which the founders found strange). The way's next cell keeps its ring.

  const move = useCallback(
    (to: Cell, info: SelectInfo) => {
      if (solved || !pass(at, to)) return;
      // Exploring is never wrong: steps carry no `correct`, so wrong turns don't count as errors for accuracy/BKT.
      ctx.emit({ type: "select", levelId: ctx.levelId, activityId: ctx.activityId, target: `cell${way[0]}`, actual: `cell${to}`, latencyMs: clock.ms(), pointerType: info.pointerType });
      clock.reset();
      setAt(to);
      if (to === keyCell) setHasKey(true);
      if (to === goal) answer(ctx, { target: "goal", actual: "goal", correct: true, latencyMs: 0, info });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `pass` reads open, door and hasKey, listed here
    [at, ctx, clock, goal, open, solved, way, hasKey, door, keyCell],
  );

  // Arrow keys move too (keyboard users).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d === undefined || document.querySelector('[aria-modal="true"]')) return;
      if (e.repeat) return void e.preventDefault(); // held key = one step
      const to = at + d;
      if ((d === -1 && at % n === 0) || (d === 1 && at % n === n - 1) || to < 0 || to >= n * n) return;
      e.preventDefault();
      // The same debounce as every target, so a tremor can't take two steps.
      const since = ctx.lastAccept.current === null ? null : performance.now() - ctx.lastAccept.current;
      if (pressDecision(Infinity, since, ctx.profile) === "debounced") return ctx.emit({ type: "debounced", target: "maze", pointerType: "keyboard" });
      markAccept(ctx);
      ctx.onAccept?.("keyboard");
      move(to, { pointerType: "keyboard" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, n, move, ctx]);

  const hedge = n <= 4 ? 15 : n <= 6 ? 17 : 19;
  const lines: string[] = [];
  for (let c = 0; c < n * n; c++) {
    const r = Math.floor(c / n);
    const k = c % n;
    if (k < n - 1 && !open.has(edge(c, c + 1))) lines.push(`M${(k + 1) * 100} ${r * 100}V${(r + 1) * 100}`);
    if (r < n - 1 && !open.has(edge(c, c + n))) lines.push(`M${k * 100} ${(r + 1) * 100}H${(k + 1) * 100}`);
  }
  // The locked door: a thick wooden bar across the open edge until the key is taken.
  const doorLine = (() => {
    if (!door || hasKey) return null;
    const [a, b] = door.split("-").map(Number);
    const r = Math.floor(a / n);
    const k = a % n;
    return b === a + 1 ? `M${(k + 1) * 100} ${r * 100 + 12}V${(r + 1) * 100 - 12}` : `M${k * 100 + 12} ${(r + 1) * 100}H${(k + 1) * 100 - 12}`;
  })();
  // The pad: up / left / right / down, each a full-size target; a way with a wall is left out (and out of scanning).
  // Beside the maze it stands like the arrow keys of a keyboard; under it, on a phone, the four are one row (← ↑ ↓ →).
  const dirs: [string, Cell, boolean, string, typeof ArrowUp][] = [
    ["left", at - 1, at % n > 0, "2 / 1", ArrowLeft],
    ["up", at - n, Math.floor(at / n) > 0, "1 / 2", ArrowUp],
    ["down", at + n, Math.floor(at / n) < n - 1, "2 / 2", ArrowDown],
    ["right", at + 1, at % n < n - 1, "2 / 3", ArrowRight],
  ];
  return (
    <Frame
      alone
      prompt={t(keyCell !== undefined ? "act.skill.maze.key" : "act.maze")}
      speakKey={`maze${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[330, 170]}
    >
      <Filled>
        {({ w, h }) => {
          const beside = w > h * 1.15;
          const key = Math.floor(beside ? Math.max(60, Math.min(104, h * 0.24, (w - h) / 3 - 20)) : Math.max(60, Math.min(92, (w - 36) / 4)));
          const side = Math.floor(beside ? Math.min(h, w - 3 * key - 56) : Math.min(w, h - key - 18));
          const cell = side / n;
          const pos = (c: Cell) => ({ left: (c % n) * cell, top: Math.floor(c / n) * cell, width: cell, height: cell });
          return (
            <div className={`flex items-center justify-center ${beside ? "gap-9" : "flex-col gap-[18px]"}`}>
              <div className="fk-garden relative shrink-0" style={{ width: side, height: side, borderRadius: cell * 0.26 }}>
                <svg viewBox={`-6 -6 ${n * 100 + 12} ${n * 100 + 12}`} className="absolute inset-0 size-full" aria-hidden>
                  {/* A light tile on every place, so the way to go is easy to see. */}
                  <g className="fk-land-art" fill="rgba(var(--shine), .5)">
                    {Array.from({ length: n * n }, (_, c) => (
                      <rect key={c} x={(c % n) * 100 + 17} y={Math.floor(c / n) * 100 + 17} width="66" height="66" rx="22" />
                    ))}
                  </g>
                  {/* Hedges: a dark green line with a lighter one on top. Thin in a big maze, so the way stays wide. */}
                  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <g stroke="var(--pic-grass3)" strokeWidth={hedge}>
                      <rect x="0" y="0" width={n * 100} height={n * 100} rx="26" />
                      <path d={lines.join("")} />
                    </g>
                    <g stroke="var(--pic-grass2)" strokeWidth={hedge * 0.38} transform={`translate(${-hedge * 0.12} ${-hedge * 0.16})`}>
                      <rect x="0" y="0" width={n * 100} height={n * 100} rx="26" />
                      <path d={lines.join("")} />
                    </g>
                  </g>
                  {doorLine && <path d={doorLine} stroke="var(--pic-bark3)" strokeWidth={hedge * 1.7} strokeLinecap="round" />}
                  {doorLine && <path d={doorLine} stroke="var(--pic-gold2)" strokeWidth={hedge * 0.6} strokeLinecap="round" strokeDasharray="1 40" />}
                </svg>
                <span className="absolute grid place-items-center leading-none" style={{ ...pos(goal), fontSize: cell * 0.56 }} aria-hidden>⭐</span>
                {keyCell !== undefined && !hasKey && (
                  <span className="absolute grid place-items-center leading-none" style={{ ...pos(keyCell), fontSize: cell * 0.52 }} aria-hidden>🔑</span>
                )}
                {way[0] !== undefined && ctx.profile.hintLevel >= 1 && (
                  <span className="pointer-events-none absolute" style={{ ...pos(way[0]), padding: cell * 0.11 }} aria-hidden>
                    <span className="block size-full rounded-[28%] border-[3px] border-dashed border-edge" />
                  </span>
                )}
                <span className="pointer-events-none absolute grid place-items-center transition-all duration-300" style={pos(at)} aria-hidden>
                  <CloudySoft face={solved ? "glad" : "calm"} width="82%" />
                </span>
              </div>
              <div className={`grid shrink-0 ${beside ? "grid-cols-3" : "grid-cols-4"} gap-2.5`} role="group" aria-label={t("act.maze")}>
                {dirs.map(([d, to, inside, area, Arrow]) => {
                  const ok = !solved && inside && pass(at, to);
                  return (
                    <Target
                      key={d}
                      label={t(`act.go_${d}`)}
                      disabled={!ok}
                      scanSkip={!ok}
                      onSelect={(info) => move(to, info)}
                      pulse={ok && ctx.profile.hintLevel >= 1 && way[0] === to}
                      className="fk-opt grid place-items-center text-ink disabled:opacity-30"
                      style={{ width: key, height: key, gridArea: beside ? area : undefined }}
                    >
                      <Arrow size={Math.round(key * 0.48)} strokeWidth={3} aria-hidden />
                    </Target>
                  );
                })}
              </div>
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}
