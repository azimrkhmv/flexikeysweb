"use client";

import type { CSSProperties, ReactNode } from "react";
import { Fluff } from "@/components/CloudySoft";
import { flower, useFills } from "@/components/Island";
import { ItemArt } from "@/components/ItemArt";
import { ringStyle, WATER_COLOURS } from "@/content/taskColors";
import { E, N, S, W } from "@/lib/games/reasoning";
import { useRoom, type Box } from "./room";

// What single games are played with (B241): scales, pipes in a garden, a street of houses, a train, a market stall, a
// balloon. Drawn like the islands (see things.tsx). A drawing with an exact place for something (a bowl, a window) is
// drawn at its size in px, so the thing in it stands where the drawing has its place.

// ---------------------------------------------------------------- scales
/** The height of a pair of scales for each px of its width. */
export const SCALES = 0.66;
/**
 * A pair of scales: the beam goes down on the heavier side, and a bowl hangs from each end of it. `tilt` as in
 * lib/games/reasoning.ts `Scale`. `left` and `right`: what lies in the bowls, a drawing of 240 units wide (`u` px each).
 */
export function ScalesArt({ w, tilt, left, right }: { w: number; tilt: -1 | 0 | 1; left: ReactNode; right: ReactNode }) {
  const [f, defs] = useFills(["bark", "gold"]);
  const u = w / 240;
  const bowl = (side: -1 | 1, inside: ReactNode) => (
    <span className="fk-tip-y absolute" style={{ left: (120 + side * 78 - 42) * u, top: 25 * u, width: 84 * u, height: 92 * u, "--dy": `${side * tilt * 13 * u}px` } as CSSProperties}>
      <svg viewBox="0 0 84 92" className="absolute inset-0 size-full">
        <path d="M42 0L4 63M42 0L80 63" fill="none" stroke="var(--pic-bark3)" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className="absolute inset-x-0 flex flex-wrap-reverse items-end justify-center" style={{ bottom: 23 * u }}>
        {inside}
      </span>
      <svg viewBox="0 0 84 92" className="fk-line absolute inset-0 size-full overflow-visible">
        <path d="M1 63H83Q80 91 42 91Q4 91 1 63Z" fill={f("gold")} />
        <path d="M2 63.5H82" fill="none" stroke="var(--pic-gold3)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </span>
  );
  return (
    <span className="relative block shrink-0" style={{ width: w, height: Math.round(w * SCALES) }} aria-hidden>
      <svg viewBox="0 0 240 158" className="fk-line absolute inset-0 size-full overflow-visible">
        {defs}
        <ellipse cx="120" cy="153" rx="62" ry="6" fill="rgba(var(--shadow), .16)" stroke="none" />
        <rect x="114" y="22" width="12" height="122" rx="6" fill={f("bark")} />
        <path d="M80 153Q78 136 104 135H136Q162 136 160 153Z" fill={f("bark")} />
        <g className="fk-tip" style={{ "--tip": `${tilt * 9}deg` } as CSSProperties}>
          <path d="M42 25Q120 9 198 25" fill="none" stroke="var(--pic-bark3)" strokeWidth="11" strokeLinecap="round" />
          <path d="M46 22.5Q120 7.5 194 22.5" fill="none" stroke="var(--pic-bark1)" strokeWidth="3.4" strokeLinecap="round" opacity=".8" />
        </g>
        <circle cx="120" cy="18" r="11" fill={f("gold")} />
      </svg>
      {bowl(-1, left)}
      {bowl(1, right)}
    </span>
  );
}

// ---------------------------------------------------------------- pipes
const SIDES = [N, E, S, W];
const EDGE: Record<number, string> = { [N]: "50 0", [E]: "100 50", [S]: "50 100", [W]: "0 50" };
/** The collar where a pipe meets the edge of its tile: x, y, width, height. */
const COLLAR: Record<number, [number, number, number, number]> = { [N]: [27, -1, 46, 10], [E]: [91, 27, 10, 46], [S]: [27, 91, 46, 10], [W]: [-1, 27, 10, 46] };
/** The line along the middle of a pipe piece, drawn the way the water runs when it comes in at the side `inlet`. */
function pipeLine(mask: number, inlet = 0) {
  const open = SIDES.filter((d) => mask & d);
  if (open.length === 2) {
    const [a, b] = open[1] === inlet ? [open[1], open[0]] : open;
    return `M${EDGE[a]}Q50 50 ${EDGE[b]}`; // straight, or a round bend
  }
  return open.map((d) => (d === inlet ? `M${EDGE[d]}L50 50` : `M50 50L${EDGE[d]}`)).join("");
}
const pipeColour = (wet: boolean) => (wet ? WATER_COLOURS.wet : WATER_COLOURS.dry);
const collarColour = (wet: boolean) => `color-mix(in srgb, ${pipeColour(wet)} 70%, var(--pic-dark))`;
/** The pipe itself: its body, the light along it, and the water that runs through it. */
const Pipe = ({ d, wet, joint }: { d: string; wet: boolean; joint?: boolean }) => (
  <g fill="none">
    <path d={d} stroke={pipeColour(wet)} strokeWidth="32" />
    {joint && <circle cx="50" cy="50" r="20" fill={pipeColour(wet)} />}
    <path d={d} stroke="rgba(var(--shine), .36)" strokeWidth="10" />
    {wet && <path className="fk-flow" d={d} stroke="rgba(var(--shine), .95)" strokeWidth="8" strokeLinecap="round" strokeDasharray="1 24" />}
  </g>
);

/**
 * A pipe piece in its tile. `mask`: its openings before any turn; `spun`: the quarter turns made since, so it visibly
 * turns; `inlet`: the side the water comes in at, as the piece lies now. Water is blue and moves, a dry pipe is grey.
 */
export function PipeArt({ mask, spun, wet, inlet = 0 }: { mask: number; spun: number; wet: boolean; inlet?: number }) {
  // The side of the unturned piece that lies at `inlet` now.
  const from = SIDES[(SIDES.indexOf(inlet) - spun) & 3];
  const open = SIDES.filter((d) => mask & d);
  return (
    <svg viewBox="0 0 100 100" className="fk-task-ring block size-full" style={ringStyle(wet ? "water-wet" : "water-dry")} aria-hidden>
      <g className="fk-spin" style={{ transform: `rotate(${spun * 90}deg)` }}>
        <Pipe d={pipeLine(mask, inlet ? from : 0)} wet={wet} joint={open.length > 2} />
        {open.map((d) => {
          const [x, y, w, h] = COLLAR[d];
          return <rect key={d} x={x} y={y} width={w} height={h} rx="3.5" fill={collarColour(wet)} />;
        })}
      </g>
    </svg>
  );
}

/** The water tap beside its row (`side` px wide, as high as a tile): its mouth joins the first pipe. */
export function TapArt({ side, cell }: { side: number; cell: number }) {
  const [f, defs] = useFills(["blue", "gold"]);
  const u = (side / cell) * 100;
  return (
    <svg viewBox={`0 0 ${u} 100`} width={side} height={cell} className="fk-line block overflow-visible" aria-hidden>
      {defs}
      <rect x={u - 28} y="16" width="11" height="22" rx="3" fill="var(--pic-blue3)" />
      <rect x={u - 46} y="33" width="50" height="34" rx="14" fill={f("blue")} />
      <rect x={u - 44} y="5" width="43" height="14" rx="7" fill={f("gold")} />
      <rect x={u - 9} y="27" width="11" height="46" rx="3.5" fill="var(--pic-blue3)" />
    </svg>
  );
}

/**
 * The flower at the end of the pipes, beside the last tile of its row or under the last tile of its column: a bud
 * until the water has come, then it opens.
 */
export function WaterFlower({ side, cell, below, wet }: { side: number; cell: number; below?: boolean; wet: boolean }) {
  const [f, defs] = useFills(["bloom", "gold", "soil"]);
  const u = (side / cell) * 100;
  const [x, y] = below ? [50, u - 3] : [Math.min(u - 20, 14 + u / 2), 92];
  return (
    <svg viewBox={below ? `0 0 100 ${u}` : `0 0 ${u} 100`} width={below ? cell : side} height={below ? side : cell} className="fk-line block overflow-visible" aria-hidden>
      {defs}
      <g stroke="none">{below ? <Pipe d="M50 -2V9" wet={wet} /> : <Pipe d="M-2 50H9" wet={wet} />}</g>
      <rect {...(below ? { x: 27, y: 6, width: 46, height: 7 } : { x: 6, y: 27, width: 7, height: 46 })} rx="3" fill={collarColour(wet)} />
      <ellipse cx={x} cy={y} rx="25" ry="7" fill={f("soil")} />
      <g transform={`translate(${x} ${y - 2}) scale(${below ? 0.92 : 1.12})`}>
        {wet ? (
          <g className="fk-grow">{flower(f, "bloom")}</g>
        ) : (
          <>
            <path d="M0 0Q4 -13 0 -26" stroke="var(--pic-pine2)" strokeWidth="5" fill="none" strokeLinecap="round" />
            <ellipse cx="-9" cy="-10" rx="9" ry="5" transform="rotate(24 -9 -10)" fill="var(--pic-pine2)" />
            <ellipse cy="-33" rx="9.5" ry="12.5" fill={f("bloom")} />
            <path d="M-9 -27Q0 -18 9 -27Q6 -20 0 -20Q-6 -20 -9 -27Z" fill="var(--pic-pine2)" />
          </>
        )}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- houses
/** The height of a house for each px of its width. */
export const HOUSE = 1.08;
/** A house of the street: its number on the roof, and who lives there in the window. `now`: the one that is asked about. */
export function HouseArt({ w, n, now, children }: { w: number; n: number; now?: boolean; children?: ReactNode }) {
  const [f, defs] = useFills(["milk", "roof", "bark"]);
  const u = w / 100;
  return (
    <span className="relative block shrink-0" style={{ width: w, height: Math.round(w * HOUSE) }}>
      <svg viewBox="0 0 100 108" className="fk-line absolute inset-0 size-full overflow-visible" aria-hidden>
        {defs}
        <ellipse cx="50" cy="106" rx="46" ry="4" fill="rgba(var(--shadow), .16)" stroke="none" />
        <rect x="71" y="6" width="13" height="28" rx="5" fill={f("bark")} />
        <rect x="12" y="38" width="76" height="68" rx="13" fill={f("milk")} />
        <path d="M5 49Q1 45 5 40L42 6Q50 -1 58 6L95 40Q99 45 95 49Q92 52 88 52H12Q8 52 5 49Z" fill={f("roof")} />
        <circle cx="50" cy="31" r="14" fill="var(--pic-milk1)" />
        <rect x="24" y="58" width="52" height="42" rx="11" fill="var(--pic-blue1)" stroke={now ? "var(--pic-dark)" : "var(--pic-bark2)"} strokeWidth={now ? 5 : 4} strokeDasharray={now ? "7 6" : undefined} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-x-0 text-center font-extrabold leading-none" style={{ top: 20.5 * u, fontSize: 21 * u, color: "var(--pic-dark)" }}>
        {n}
      </span>
      <span className="absolute grid place-items-center font-extrabold leading-none" style={{ left: 24 * u, top: 58 * u, width: 52 * u, height: 42 * u, fontSize: 28 * u, color: "var(--pic-dark)" }}>
        {children}
      </span>
    </span>
  );
}

/** A small house with its number in it, for a clue. */
export const HouseSign = ({ size, n }: { size: number; n: number }) => (
  <span className="relative grid shrink-0 place-items-center font-extrabold leading-none" style={{ width: size, height: size, fontSize: size * 0.46, color: "var(--pic-dark)" }}>
    <svg viewBox="0 0 48 48" className="fk-line absolute inset-0 size-full overflow-visible" aria-hidden>
      <path d="M8 20H40V39Q40 46 33 46H15Q8 46 8 39Z" fill="var(--pic-gold1)" />
      <path d="M4 25Q1 23 4 20L20.5 4.4Q24 1.4 27.5 4.4L44 20Q47 23 44 25Q42 27 39 25L24 12L9 25Q6 27 4 25Z" fill="var(--pic-roof2)" />
    </svg>
    <span className="relative" style={{ marginTop: size * 0.3 }}>
      {n}
    </span>
  </span>
);

// ---------------------------------------------------------------- train
/** The places of a row of pictures: the wagons of a little train, the first one behind the engine. */
export function Train({ n, children }: { n: number; children: (k: number, size: number) => ReactNode }) {
  const { w, h } = useRoom();
  const [f, defs] = useFills(["roof", "bark", "gold", "milk"]);
  const gap = n > 5 ? 4 : 7;
  const size = Math.floor(Math.max(30, Math.min(112, (w - n * gap) / (n + 0.95), h / 1.32)));
  const wheels = Math.round(size * 0.24);
  return (
    <div className="flex items-end justify-center" style={{ gap }} aria-live="polite">
      <svg viewBox="0 0 95 124" width={size * 0.95} height={size * 1.24} className="fk-line block shrink-0 overflow-visible" aria-hidden>
        {defs}
        <g className="fk-steam" stroke="none">
          <circle cx="22" cy="14" r="9" fill={f("milk")} />
          <circle cx="35" cy="6" r="6.5" fill={f("milk")} />
        </g>
        <path d="M14 28H32L29 52H17Z" fill={f("bark")} />
        <rect x="4" y="50" width="62" height="50" rx="18" fill={f("roof")} />
        <rect x="46" y="24" width="45" height="76" rx="12" fill={f("roof")} />
        <rect x="55" y="36" width="27" height="25" rx="7" fill="var(--pic-blue1)" />
        <circle cx="13" cy="72" r="7" fill={f("gold")} />
        <rect x="2" y="94" width="91" height="10" rx="5" fill="var(--pic-bark3)" />
        {[22, 50, 76].map((x) => (
          <g key={x}>
            <circle cx={x} cy="110" r="13" fill={f("bark")} />
            <circle cx={x} cy="110" r="4.5" fill="var(--pic-gold1)" stroke="none" />
          </g>
        ))}
      </svg>
      {Array.from({ length: n }, (_, k) => (
        <span key={k} className="relative block shrink-0" style={{ width: size, paddingBottom: wheels }}>
          {children(k, size)}
          <span className="absolute inset-x-[16%] bottom-0 flex justify-between" aria-hidden>
            {[0, 1].map((i) => (
              <span key={i} className="fk-wheel block rounded-full" style={{ width: wheels, height: wheels }} />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- market stall
/**
 * A stall of the bazaar: a striped awning, a counter with `cols` things on it (`children` gets the room of one of them),
 * and on the front of the counter what belongs to each of them (`front`: its price).
 */
export function Stall({ cols, children, front }: { cols: number; children: (room: Box) => ReactNode; front: ReactNode }) {
  const { w, h } = useRoom();
  const wide = Math.round(Math.min(w, 560, Math.max(320, h * 2.5)));
  // A narrow stall (beside the money, on a phone held sideways): what is on the counter stands in two rows.
  const rows = cols > 1 && wide < 300 ? 2 : 1;
  const high = Math.round(Math.max(148, Math.min(h, wide * 0.6, 280))) + (rows - 1) * 40;
  const roof = Math.round(Math.min(wide * 0.14, high * 0.24));
  const counter = Math.round(Math.max(rows * 44, high * 0.24));
  const inside = { w: Math.round(wide * 0.88), h: high - roof - counter - 4 };
  const n = Math.round(wide / (roof * 0.76)) | 1; // stripes, the same colour at both ends
  const s = wide / n;
  const places = { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, width: inside.w, left: (wide - inside.w) / 2 };
  return (
    <div className="relative" style={{ width: wide, height: high }}>
      <span className="fk-stall absolute" style={{ inset: `${roof * 0.4}px ${wide * 0.03}px ${counter * 0.6}px` }} aria-hidden />
      <svg viewBox={`0 0 ${wide} ${roof}`} width={wide} height={roof} className="fk-line absolute inset-x-0 top-0 block overflow-visible" aria-hidden>
        {Array.from({ length: n }, (_, k) => (
          <path key={k} d={`M${k * s} ${roof * 0.2}h${s}V${roof - s / 2}a${s / 2} ${s / 2} 0 0 1 ${-s} 0Z`} fill={k % 2 ? "var(--pic-milk1)" : "var(--pic-roof2)"} />
        ))}
        <rect x="-3" y="0" width={wide + 6} height={roof * 0.3} rx={roof * 0.15} fill="var(--pic-roof3)" />
      </svg>
      <div className="absolute grid items-end justify-items-center" style={{ ...places, top: roof + 4, height: inside.h }}>
        {children({ w: Math.floor(inside.w / cols), h: inside.h })}
      </div>
      <div className="fk-counter absolute inset-x-0 bottom-0" style={{ height: counter }}>
        <div className="absolute inset-y-0 grid content-center items-center justify-items-center pt-2" style={rows > 1 ? { ...places, gridTemplateColumns: "1fr" } : places}>
          {front}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- small things
/** The height of a balloon for each px of its width. */
export const BALLOON = 1.16;
/** A balloon, all of them alike; its string is drawn by whoever ties it. */
export function Balloon({ size, children }: { size: number; children?: ReactNode }) {
  const [f, defs] = useFills(["violet"]);
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size * BALLOON }}>
      <svg viewBox="0 0 80 93" className="fk-line absolute inset-0 size-full overflow-visible" aria-hidden>
        {defs}
        <path d="M33 92L40 80L47 92Z" fill="var(--pic-violet3)" strokeLinejoin="round" />
        <path d="M40 2C63 2 77 19 77 41C77 63 58 82 40 82C22 82 3 63 3 41C3 19 17 2 40 2Z" fill={f("violet")} />
        <ellipse cx="25" cy="25" rx="8.5" ry="13" transform="rotate(28 25 25)" fill="rgba(var(--shine), .6)" stroke="none" />
      </svg>
      <span className="relative -mt-[12%] font-extrabold leading-none" style={{ fontSize: size * 0.36, color: "rgb(var(--shine))" }}>
        {children}
      </span>
    </span>
  );
}

/** The two faces of a memory card (each fills its card): a picture, and a small cloud in a piece of sky. */
export const CardFace = ({ size, id, found }: { size: number; id: string; found?: boolean }) => (
  <span className={`fk-cell grid size-full place-items-center ${found ? "fk-gap-ok" : ""}`} style={{ borderRadius: size * 0.2 }}>
    <ItemArt id={id} size={Math.round(size * 0.72)} />
  </span>
);
export const CardBack = ({ size }: { size: number }) => (
  <span className="fk-cardback grid size-full place-items-center" style={{ borderRadius: size * 0.2 }} aria-hidden>
    <Fluff kind="puff" style={{ width: size * 0.6 }} />
  </span>
);

/** A round orange fish that swims to the left (all fish look the same: only the child's eyes can follow them). */
export function SoftFish() {
  return (
    <svg viewBox="0 0 100 66" width="100%" className="block overflow-visible" aria-hidden>
      <g stroke="var(--pic-roof3)" strokeWidth="3" strokeLinejoin="round">
        <path d="M70 33C82 14 92 10 97 14C93 26 93 40 97 52C92 56 82 52 70 33Z" fill="var(--pic-roof2)" />
        <path d="M36 12C44 0 60 0 64 12L58 20H40Z" fill="var(--pic-roof2)" />
        <path d="M4 34C10 12 34 6 52 10C68 14 78 26 80 34C76 44 66 54 52 57C32 61 10 54 4 34Z" fill="var(--pic-gold2)" />
      </g>
      <path d="M12 28C20 16 36 12 50 15" fill="none" stroke="var(--pic-gold1)" strokeWidth="6" strokeLinecap="round" />
      <path d="M48 36C56 34 62 38 63 44C56 48 50 45 48 36Z" fill="var(--pic-roof2)" />
      <circle cx="22" cy="31" r="6" fill="var(--cloudyFace)" />
      <circle cx="20" cy="29" r="2.2" fill="rgb(var(--shine))" />
      <path d="M12 42Q18 47 24 43" fill="none" stroke="var(--cloudyFace)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Under water: sand, two plants and a few bubbles, all quiet, so nothing but the fish is there to follow. */
export function SeaBed({ w, h }: { w: number; h: number }) {
  const plant = (x: number, s: number) => (
    <g transform={`translate(${x} ${h - 6}) scale(${s})`} fill="none" stroke="var(--pic-pine2)" strokeWidth="9" strokeLinecap="round" opacity=".75">
      <path d="M0 0Q-10 -18 0 -34T0 -66" />
      <path d="M16 0Q26 -14 17 -26T19 -44" />
      <path d="M-15 0Q-24 -12 -15 -22T-18 -36" />
    </g>
  );
  const s = Math.min(1.2, h / 300);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="fk-land-art absolute inset-0" aria-hidden>
      {[[0.16, 0.2, 7], [0.19, 0.12, 4], [0.7, 0.3, 6], [0.9, 0.16, 8], [0.88, 0.26, 4], [0.46, 0.1, 5]].map(([x, y, r]) => (
        <circle key={`${x}`} cx={x * w} cy={y * h} r={r * s} fill="rgba(var(--shine), .34)" />
      ))}
      {plant(w * 0.08, s)}
      {plant(w * 0.92, s * 0.85)}
      <path d={`M0 ${h}V${h - 26 * s}Q${w * 0.25} ${h - 44 * s} ${w * 0.5} ${h - 24 * s}T${w} ${h - 30 * s}V${h}Z`} fill="var(--pic-gold1)" opacity=".75" />
    </svg>
  );
}
