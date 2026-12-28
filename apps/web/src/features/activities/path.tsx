"use client";

import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { usePlay } from "@/features/play/context";
import { CloudySoft } from "@/components/CloudySoft";
import { Target } from "@/features/play/Target";
import { ActionButton, answer, Frame, sizeFor, useActT, useClock } from "./kit";
import type { EngineProps } from "./registry";
import { Filled } from "./room";
import { Landscape } from "./things";

// Archetype C (Canvas & Guide): "Follow the path". Cloudy walks over a meadow from stone to stone, to the star. Tap the
// next glowing stone, or trace along the path with a finger/mouse — tracing is optional, never required (design: no drags).

const W = 1000;
const H = 560;
type Shape = EngineProps<"path">["activity"]["shape"];

const tri = (u: number) => 1 - Math.abs((((u % 2) + 2) % 2) - 1);
const SHAPES: Record<Shape, (t: number) => [number, number]> = {
  wave: (t) => [100 + 800 * t, 280 + 150 * Math.sin(t * Math.PI * 2.5)],
  hill: (t) => [100 + 800 * t, 450 - 320 * Math.sin(Math.PI * t)],
  zigzag: (t) => [100 + 800 * t, 440 - 320 * tri(t * 4)],
  loop: (t) => {
    const a = Math.PI + t * Math.PI * 1.75;
    return [500 + 330 * Math.cos(a), 280 + 200 * Math.sin(a)];
  },
};

export function pathPoints(shape: Shape, mirror: boolean, n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = SHAPES[shape](i / (n - 1));
    return [mirror ? W - x : x, y];
  });
}

const ROUNDS = [
  { mirror: false, stones: 6 },
  { mirror: true, stones: 6 },
  { mirror: false, stones: 8 },
];

export function Path({ activity, onDone }: EngineProps<"path">) {
  const [i, setI] = useState(0);
  const last = i + 1 >= ROUNDS.length;
  return <PathRound key={i} shape={activity.shape} {...ROUNDS[i]} index={i} last={last} next={() => (last ? onDone() : setI(i + 1))} />;
}

function PathRound({ shape, mirror, stones, index, last, next }: { shape: Shape; mirror: boolean; stones: number; index: number; last: boolean; next: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const box = useRef<HTMLDivElement>(null);
  const lastTrace = useRef(0);
  const [reached, setReached] = useState(0); // stone 0 = start, already reached
  const line = pathPoints(shape, mirror, 80);
  const pts = pathPoints(shape, mirror, stones);
  const d = `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")}`;
  const doneIdx = Math.round(((reached) / (stones - 1)) * (line.length - 1));
  const dDone = `M${line.slice(0, doneIdx + 1).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")}`;
  const solved = reached >= stones - 1;

  const advance = (info: Parameters<typeof answer>[1]["info"]) => {
    if (solved) return;
    answer(ctx, { target: `stone${reached + 1}`, actual: `stone${reached + 1}`, correct: reached + 2 >= stones || undefined, latencyMs: clock.ms(), info, quiet: reached + 2 < stones });
    clock.reset();
    setReached(reached + 1);
  };

  // Optional tracing: reaching the next stone within `traceTolerance` px counts as a step.
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (solved || !box.current || (e.pointerType !== "touch" && e.buttons !== 1)) return;
    const r = box.current.getBoundingClientRect();
    const [x, y] = pts[reached + 1];
    const dist = Math.hypot(e.clientX - (r.left + (x / W) * r.width), e.clientY - (r.top + (y / H) * r.height));
    if (e.timeStamp - lastTrace.current > 150) {
      lastTrace.current = e.timeStamp;
      ctx.emit({ type: "trace_point", levelId: ctx.levelId, activityId: ctx.activityId, offsetRatio: Math.round((dist / r.width) * 100) / 100, pointerType: e.pointerType as "touch" | "pen" | "mouse" });
    }
    // No offsetRatio: a trace is accepted anywhere inside the tolerance, so its distance says nothing about tap
    // precision. Reporting it made the engine read success as imprecision and widen help in a loop.
    if (dist <= ctx.profile.traceTolerance) advance({ pointerType: e.pointerType as "touch" | "pen" | "mouse" });
  };

  const [cx, cy] = pts[reached];
  return (
    <Frame
      alone
      prompt={t("act.path")}
      speakKey={`r${index}`}
      done={index + (solved ? 1 : 0)}
      total={ROUNDS.length}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[190, 160]}
    >
      <Filled>
        {(room) => {
          const w = Math.round(Math.min(room.w, (room.h * W) / H));
          const h = Math.round((w * H) / W);
          const size = Math.round(Math.min(sizeFor(ctx, 96), Math.max(76, w * 0.12)));
          const road = Math.max(46, ctx.profile.traceTolerance * 1.2);
          return (
            <div ref={box} onPointerMove={onMove} className="fk-on-land relative" style={{ width: w, height: h, touchAction: "none" }}>
              <div className="absolute inset-0">
                <Landscape w={w} h={h} horizon={0.13} />
              </div>
              <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden>
                <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d={d} stroke="var(--pic-bark1)" strokeWidth={road + 12} />
                  <path d={d} stroke="var(--pic-milk1)" strokeWidth={road} />
                  {reached > 0 && <path d={dDone} stroke="var(--accent)" strokeWidth="14" />}
                </g>
              </svg>
              {pts.map(([x, y], k) => {
                const isNext = k === reached + 1;
                const isEnd = k === stones - 1;
                const style = { left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` };
                const dot = (
                  <span
                    className={`grid place-items-center rounded-full border-4 border-surface leading-none shadow-soft ${k <= reached ? "bg-accent" : isEnd ? "bg-sun" : isNext ? "bg-hill1" : "bg-edge"}`}
                    style={{ width: size * (isEnd ? 0.72 : 0.54), height: size * (isEnd ? 0.72 : 0.54), fontSize: size * 0.44 }}
                  >
                    {isEnd && !solved && "⭐"}
                  </span>
                );
                return isNext && !solved ? (
                  <Target
                    key={k}
                    label={t("act.stone", { n: k + 1 })}
                    onSelect={advance}
                    pulse
                    className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
                    style={{ ...style, width: size, height: size }}
                  >
                    {dot}
                  </Target>
                ) : (
                  <span key={k} className="absolute -translate-x-1/2 -translate-y-1/2" style={style} aria-hidden>
                    {dot}
                  </span>
                );
              })}
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-[85%] transition-all duration-500"
                style={{ left: `${(cx / W) * 100}%`, top: `${(cy / H) * 100}%` }}
                aria-hidden
              >
                <CloudySoft face={solved ? "glad" : "calm"} width={Math.round(size * 1.12)} />
              </span>
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}
