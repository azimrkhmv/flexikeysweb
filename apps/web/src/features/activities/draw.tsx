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
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { ActionButton, answer, Frame, sizeFor, useActT, useClock } from "./kit";
import type { EngineProps } from "./registry";
import { Filled } from "./room";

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
  return <div className="grid min-h-[480px] place-items-center" role="status" aria-busy="true"><span className="size-10 animate-spin rounded-full border-4 border-tint border-t-hill1" /></div>;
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
  const size = sizeFor(ctx, 80);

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
  const ghost = item.ghost.map((g) => pathD(g, false, false, S));
  const prompt = mode === "trace" ? t("act.trace", { x: name }) : t("act.dots");
  return (
    <Frame
      prompt={prompt}
      speak={mode === "trace" ? [[t("act.trace", { x: "" }), "ui"], [name, "learn"]] : undefined}
      speakKey={`${mode}${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
    >
      <div
        ref={box}
        onPointerMove={onMove}
        className="relative aspect-square overflow-hidden rounded-fk-lg bg-surface shadow-inner"
        style={{ touchAction: "none", width: "min(92vw, 30rem, 55dvh)" }}
      >
        <svg viewBox={`0 0 ${S} ${S}`} className="absolute inset-0 size-full" aria-hidden>
          {(mode === "trace" || solved) &&
            ghost.map((d, k) => (
              <path key={k} d={d} fill="none" stroke={solved ? "var(--accent)" : "var(--line)"} strokeWidth={solved ? 34 : 70} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          {mode === "trace" && !solved && ghost.map((d, k) => <path key={`c${k}`} d={d} fill="none" stroke="var(--muted)" strokeWidth="5" strokeDasharray="16 14" strokeLinecap="round" />)}
          {reached > 0 && !solved && <path d={done} fill="none" stroke="var(--accent)" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        {!solved &&
          pts.map(([x, y], k) => {
            const isNext = k === reached + 1;
            const style = { left: `${(x / S) * 100}%`, top: `${(y / S) * 100}%` };
            const dot = (
              <span
                className={`grid place-items-center rounded-full border-4 border-surface text-sm font-extrabold shadow-soft ${k <= reached ? "bg-btn text-btn-text" : isNext ? "bg-hill2 text-ink" : "bg-surface text-muted"}`}
                style={{ width: size * 0.5, height: size * 0.5 }}
              >
                {mode === "dots" ? k + 1 : ""}
              </span>
            );
            // Repeated waypoints (a stroke that returns) are drawn once, by the next one to reach.
            if (k > reached + 1 && pts.slice(reached + 1, k).some(([a, b]) => a === x && b === y)) return null;
            return isNext ? (
              <Target key={k} label={t("act.dot", { n: k + 1 })} onSelect={advance} pulse className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full" style={{ ...style, width: size, height: size }}>
                {dot}
              </Target>
            ) : (
              <span key={k} className="absolute -translate-x-1/2 -translate-y-1/2" style={style} aria-hidden>
                {dot}
              </span>
            );
          })}
        {solved && <p className="absolute inset-x-0 bottom-3 text-center text-3xl font-extrabold text-ink">{name}</p>}
      </div>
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

function Palette({ color, onPick }: { color: string; onPick: (hex: string) => void }) {
  const ctx = usePlay();
  const size = Math.max(64, Math.round(68 * ctx.profile.targetScale));
  return (
    <div className="flex flex-wrap justify-center gap-2" role="group">
      {PALETTE.map((p) => (
        <Target
          key={p.id}
          label={vocab(p.id).word[ctx.uiLang]}
          onSelect={() => onPick(p.hex)}
          selected={color === p.hex}
          className={`fk-task-ring rounded-full border-4 ${color === p.hex ? "border-ink" : "border-surface"}`}
          style={{ ...ringStyle(`pen-${p.id.slice(2)}`), width: size, height: size, background: p.hex }}
        >
          <span className="sr-only">{vocab(p.id).word[ctx.uiLang]}</span>
        </Target>
      ))}
    </div>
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
    >
      {/* Picture beside the controls on wide screens, above them on phones; its width also follows the
          screen height so the palette and Done stay in view without scrolling. */}
      <div className="flex flex-col items-center gap-4 lg:flex-row lg:gap-8">
        <div className="relative overflow-hidden rounded-fk-lg bg-surface shadow-inner" style={{ aspectRatio: `${aspect}`, width: `min(92vw, 34rem, ${Math.round(55 * aspect)}dvh)` }}>
          <PaintLayer strokes={paint.strokes} color={color} width={width} onStart={paint.add} onExtend={paint.extend} />
          {art && <div className="pointer-events-none absolute inset-0">{art}</div>}
        </div>
        <div className="flex flex-col items-center gap-4 lg:max-w-56 short:lg:max-w-80 short:gap-3">
          <Palette color={color} onPick={setColor} />
          <div className="flex flex-wrap justify-center gap-3">
            <Target label={t("act.paint_for_me")} onSelect={forMe} className="rounded-full bg-tint px-6 font-extrabold text-ink shadow-soft">
              ✨ {t("act.paint_for_me")}
            </Target>
            <Target label={t("act.undo")} onSelect={paint.undo} disabled={!paint.strokes.length} className="rounded-full bg-surface-2 px-6 font-extrabold text-ink shadow-soft disabled:opacity-40">
              ↩️ {t("act.undo")}
            </Target>
          </div>
        </div>
      </div>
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
    const size = sizeFor(ctx, 150);
    return (
      <Frame prompt={t("act.color_pick")} speakKey="pick" done={0} total={1}>
        <div className="flex flex-wrap justify-center gap-4">
          {items.map((it) => (
            <Target key={it.id} label={it.names[ctx.learnLang]} onSelect={() => setChosen(it)} className="grid place-items-center rounded-fk-lg border-4 border-surface bg-surface-2 p-3 shadow-soft hover:bg-tint" style={{ width: size, height: size }}>
              <ColoringArt item={it} />
            </Target>
          ))}
        </div>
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
