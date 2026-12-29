import { useId, type CSSProperties, type ReactNode } from "react";
import type { Area } from "@/lib/skill";
import { ActLayer, HANDS_OF, type CloudyAct } from "./CloudyActs";
import { CloudySoft, type CloudyForm, type SoftFace } from "./CloudySoft";

// The islands (Cloud Islands, chosen 23 Dec 2026): small worlds in the sky. Soft round things only, light at the top
// left, no outlines and no sharp corners. Colours: the picture tokens (lib/theme.ts). No image files. What is new grows
// once when the page opens (`.fk-grow` in globals.css); on the home page the next days' islands float a little.
// `Island`: the child's own, with Cloudy. `AreaIsle`: one skill area, fuller with its best level. `DayIsle`: one day of
// the plan. `BareIsle`: land only.

const BALLS = ["grass", "pine", "bloom", "roof", "gold", "soil", "bark", "milk"] as const;
/** The picture tokens a round thing can be made of (lib/theme.ts PIC_COLOURS: light, middle, dark). */
export type Ball = (typeof BALLS)[number] | "leaf" | "blue" | "violet" | "pink" | "skin" | "paper";
export type Fill = (b: Ball) => string;

/** This drawing's own gradients (`balls`: those it needs): several drawings on one page never share an id. */
export function useFills(balls: readonly Ball[] = BALLS): [Fill, ReactNode] {
  const id = `i${useId().replace(/[^\w-]/g, "")}`;
  return [
    (b) => `url(#${id}-${b})`,
    <defs key="defs">
      {balls.map((b) => (
        <radialGradient key={b} id={`${id}-${b}`} cx=".5" cy=".5" r=".64" fx=".33" fy=".22">
          {[0, 0.5, 1].map((at, i) => (
            <stop key={at} offset={at} stopColor={`var(--pic-${b}${i + 1})`} />
          ))}
        </radialGradient>
      ))}
    </defs>,
  ];
}

const circle = (x: number, y: number, r: number, fill: string) => <circle cx={x} cy={y} r={r} fill={fill} />;

// Every thing stands on 0,0.
export const tree = (f: Fill, top: Ball) => (
  <>
    <rect x="-6" y="-38" width="12" height="40" rx="6" fill={f("bark")} />
    {circle(-18, -52, 22, f(top))}
    {circle(18, -54, 22, f(top))}
    {circle(0, -74, 26, f(top))}
  </>
);
export const pine = (f: Fill) => (
  <>
    <rect x="-5" y="-20" width="10" height="22" rx="5" fill={f("bark")} />
    <ellipse cy="-28" rx="27" ry="17" fill={f("pine")} />
    <ellipse cy="-48" rx="21" ry="16" fill={f("pine")} />
    <ellipse cy="-66" rx="14" ry="14" fill={f("pine")} />
  </>
);
export const house = (f: Fill) => (
  <>
    <rect x="-27" y="-44" width="54" height="46" rx="15" fill={f("milk")} />
    <path d="M-37 -40Q-32 -80 0 -82Q32 -80 37 -40Q0 -30 -37 -40Z" fill={f("roof")} />
    <rect x="-9" y="-25" width="18" height="27" rx="9" fill={f("bark")} />
    {circle(17, -22, 6, f("gold"))}
  </>
);
const mushroom = (f: Fill) => (
  <>
    <rect x="-9" y="-26" width="18" height="28" rx="9" fill={f("milk")} />
    <path d="M-31 -22Q-28 -58 0 -58Q28 -58 31 -22Q0 -12 -31 -22Z" fill={f("roof")} />
    <g fill="rgba(var(--shine), .55)">
      <circle cx="-12" cy="-38" r="5" />
      <circle cx="9" cy="-44" r="6" />
      <circle cx="17" cy="-28" r="4" />
    </g>
  </>
);
export const flower = (f: Fill, petals: Ball) => (
  <>
    <path d="M0 0Q4 -16 0 -30" stroke="var(--pic-pine2)" strokeWidth="5" fill="none" strokeLinecap="round" />
    {[0, 72, 144, 216, 288].map((a) => (
      <circle key={a} cy="-10" r="9" fill={f(petals)} transform={`translate(0 -36) rotate(${a})`} />
    ))}
    {circle(0, -36, 7, f(petals === "gold" ? "roof" : "gold"))}
  </>
);
const sprout = (f: Fill) => (
  <>
    <ellipse cy="-3" rx="26" ry="11" fill={f("soil")} />
    <path d="M0 -8Q-2 -24 1 -36" stroke="var(--pic-pine3)" strokeWidth="6" fill="none" strokeLinecap="round" />
    <ellipse cx="-13" cy="-40" rx="15" ry="9" transform="rotate(24 -13 -40)" fill={f("grass")} />
    <ellipse cx="15" cy="-42" rx="15" ry="9" transform="rotate(-24 15 -42)" fill={f("grass")} />
  </>
);

/** What stands in the middle of each skill area's island. */
const LANDMARK: Record<Exclude<Area, "access">, (f: Fill) => ReactNode> = {
  // a sunflower
  attention: (f) => (
    <>
      <path d="M0 0Q5 -26 0 -56" stroke="var(--pic-pine3)" strokeWidth="9" fill="none" strokeLinecap="round" />
      <ellipse cx="17" cy="-22" rx="17" ry="9" transform="rotate(-24 17 -22)" fill={f("grass")} />
      {Array.from({ length: 9 }, (_, i) => (
        <ellipse key={i} cy="-27" rx="11" ry="16" fill={f("gold")} transform={`translate(0 -80) rotate(${i * 40})`} />
      ))}
      {circle(0, -80, 21, f("bark"))}
    </>
  ),
  memory: house,
  // a rainbow
  flexibility: (f) => (
    <>
      {(["bloom", "gold", "pine"] as const).map((b, i) => (
        <path key={b} d={`M${-46 + i * 14} -4V-44A${46 - i * 14} ${46 - i * 14} 0 0 1 ${46 - i * 14} -44V-4`} stroke={`var(--pic-${b}2)`} strokeWidth="15" fill="none" strokeLinecap="round" />
      ))}
      {[-46, 46].map((x) => (
        <circle key={x} cx={x} cy="-2" r="13" fill={f("milk")} />
      ))}
      {[-28, 28].map((x) => (
        <circle key={x} cx={x} r="13" fill={f("milk")} />
      ))}
    </>
  ),
  // a warm lamp
  reasoning: (f) => (
    <>
      <rect x="-5" y="-50" width="10" height="52" rx="5" fill={f("bark")} />
      <circle cy="-78" r="42" fill="var(--pic-gold1)" opacity=".45" />
      {circle(0, -78, 29, f("gold"))}
      <rect x="-14" y="-56" width="28" height="13" rx="6.5" fill={f("bark")} />
    </>
  ),
  // an open book
  literacy: (f) => (
    <>
      <path d="M0 -8Q-30 -24 -58 -12Q-64 -10 -64 -18V-60Q-64 -68 -56 -70Q-26 -78 0 -60Q26 -78 56 -70Q64 -68 64 -60V-18Q64 -10 58 -12Q30 -24 0 -8Z" fill={f("roof")} />
      <path d="M0 -16Q-26 -30 -54 -22V-66Q-26 -74 0 -58Q26 -74 54 -66V-22Q26 -30 0 -16Z" fill={f("milk")} />
      <path d="M0 -54V-22M-42 -56Q-26 -58 -14 -50M-42 -42Q-26 -44 -14 -36M42 -56Q26 -58 14 -50M42 -42Q26 -44 14 -36" stroke="var(--pic-milk3)" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  // three toy blocks
  numeracy: (f) => (
    <>
      <rect x="-42" y="-38" width="40" height="40" rx="13" fill={f("pine")} />
      <rect x="2" y="-38" width="40" height="40" rx="13" fill={f("roof")} />
      <rect x="-20" y="-78" width="40" height="40" rx="13" fill={f("gold")} />
    </>
  ),
  // a balloon
  speed: (f) => (
    <>
      <path d="M0 -48Q7 -24 0 0" stroke="var(--pic-milk3)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cy="-80" rx="30" ry="34" fill={f("bloom")} />
      <ellipse cx="-11" cy="-93" rx="7" ry="11" transform="rotate(24 -11 -93)" fill="rgba(var(--shine), .5)" />
    </>
  ),
};

/**
 * What stands on the island of each of the 28 plan days (B238). Four worlds, one a week, climbing: a meadow, a forest, a
 * village and a festival; the seventh day has the week's big thing.
 */
const DAY_THINGS: [scale: number, draw: (f: Fill) => ReactNode][] = [
  [1.7, (f) => flower(f, "bloom")], [1.1, (f) => tree(f, "grass")], [1.5, mushroom], [1.7, (f) => flower(f, "gold")], [1.6, sprout], [1.1, (f) => tree(f, "bloom")], [1, LANDMARK.attention],
  [1.3, pine], [1.5, mushroom], [1.1, (f) => tree(f, "grass")], [1.3, pine], [1.7, (f) => flower(f, "bloom")], [1.3, pine], [1.05, LANDMARK.reasoning],
  [1.1, (f) => tree(f, "bloom")], [1.25, house], [1.2, LANDMARK.numeracy], [1.7, (f) => flower(f, "gold")], [1.25, house], [1.3, pine], [1.2, LANDMARK.literacy],
  [1.1, (f) => tree(f, "grass")], [1, LANDMARK.speed], [1.5, mushroom], [1.2, LANDMARK.numeracy], [1.1, (f) => tree(f, "bloom")], [1, LANDMARK.speed], [1.2, LANDMARK.flexibility],
];
/** The two small things beside it, one pair for each week. */
const DAY_SIDES: [(f: Fill) => ReactNode, (f: Fill) => ReactNode][] = [
  [sprout, (f) => flower(f, "gold")],
  [pine, mushroom],
  [(f) => tree(f, "grass"), (f) => flower(f, "bloom")],
  [(f) => flower(f, "bloom"), (f) => flower(f, "gold")],
];
const dayThings = (f: Fill, n: number, how: { him?: boolean; done?: boolean } = {}) => {
  const [scale, draw] = DAY_THINGS[n % DAY_THINGS.length];
  const [left, right] = DAY_SIDES[Math.floor(n / 7) % DAY_SIDES.length];
  return (
    <>
      {put(f, [94, -6, 0.62, right], "right")}
      {/* Cloudy stands in the middle: the day's thing stands behind him, to the left. */}
      {how.him ? put(f, [-98, -4, scale * 0.86, draw], "main") : put(f, [-96, 0, 0.62, left], "left")}
      {!how.him && put(f, [0, 10, scale, draw], "main")}
      {how.done && [[-62, 32, "gold"] as const, [58, 34, "bloom"] as const].map(([x, y, b]) => put(f, [x, y, 0.8, (g) => flower(g, b)], b))}
    </>
  );
};

type Thing = [x: number, y: number, scale: number, draw: (f: Fill) => ReactNode];
const put = (f: Fill, [x, y, s, draw]: Thing, key: string, fresh = false) => (
  <g key={key} data-thing={key} transform={`translate(${x} ${y}) scale(${s})`}>
    <g className={fresh ? "fk-grow" : undefined}>{draw(f)}</g>
  </g>
);
export const cloudShape = (f: Fill, x: number, y: number, s: number) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {circle(-46, 4, 20, f("milk"))}
    {circle(44, 6, 22, f("milk"))}
    {circle(-18, -8, 28, f("milk"))}
    {circle(18, -4, 26, f("milk"))}
    {circle(0, 10, 24, f("milk"))}
  </g>
);
const land = (f: Fill, x: number, y: number, s: number, things?: ReactNode) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-148 4C-146 70 -92 82 -70 112C-50 140 -28 152 0 152C30 152 50 138 72 110C94 82 146 70 148 4Z" fill={f("soil")} />
    <path d="M-150 0C-150 44 -126 46 -116 34C-104 62 -76 62 -66 38C-54 72 -20 70 -10 44C4 66 34 66 44 38C56 62 86 60 94 34C108 54 150 44 150 0Z" fill={f("grass")} />
    <ellipse rx="150" ry="42" fill={f("grass")} />
    <ellipse cx="-16" cy="-8" rx="112" ry="25" fill="rgba(var(--shine), .2)" />
    {things}
  </g>
);
/** Stay for good: one more after so many days with something done. The first tree is there from the start. */
const DAYS: [after: number, ...Thing][] = [
  [8, -24, -28, 0.75, pine],
  [4, 60, -24, 0.85, (f) => tree(f, "bloom")],
  [1, -64, -22, 0.95, pine],
  [2, 100, -14, 1, house],
  [0, -106, -6, 1.05, (f) => tree(f, "grass")],
  [12, 132, 2, 0.7, (f) => tree(f, "grass")],
];
/** One for each of today's finished tasks, in front. */
const TODAY: Thing[] = [
  [-122, 22, 0.8, (f) => flower(f, "bloom")],
  [122, 20, 0.72, mushroom],
  [-86, 34, 0.75, (f) => flower(f, "gold")],
  [84, 34, 0.75, (f) => flower(f, "bloom")],
  [-52, 42, 0.6, mushroom],
  [50, 42, 0.7, (f) => flower(f, "gold")],
  [18, 46, 0.65, (f) => flower(f, "bloom")],
  [-18, 46, 0.65, (f) => flower(f, "gold")],
];

/** Where the next three days wait above today's island, and the stepping stones to each of them. */
const AHEAD = [
  { x: 316, y: 12, s: 0.32, stones: [[287, 116], [303, 100], [313, 82]] },
  { x: 84, y: -40, s: 0.27, stones: [[262, 2], [238, -10], [212, -17], [186, -21], [160, -24], [134, -24]] },
  { x: 296, y: -88, s: 0.21, stones: [[122, -62], [146, -72], [172, -79], [198, -83], [224, -85], [250, -86]] },
] as const;
/** The drawing of `Island` with `ahead`, and without: IslandCloudy lays his button over Cloudy with it. */
const ISLE_BOX = { plain: { top: 0, height: 330 }, ahead: { top: -122, height: 452 } };

/**
 * `days`: earlier days with something done; `today`: tasks finished today. `him`: false leaves Cloudy's place free.
 * `form` and `turn` (how many times he has changed): from `IslandCloudy`, where he can be pressed; `act`: what he does.
 * `ahead` (B238): the plan days still to come, up to three; their islands wait above in the clouds.
 */
export function Island({ days, today, face = "calm", form, turn = 0, him = true, act = "idle", ahead }: { days: number; today: number; face?: SoftFace; form?: CloudyForm; turn?: number; him?: boolean; act?: CloudyAct; ahead?: number[] }) {
  const [f, defs] = useFills();
  const shown = Math.min(today, TODAY.length);
  const box = ahead ? ISLE_BOX.ahead : ISLE_BOX.plain;
  return (
    <svg viewBox={`0 ${box.top} 390 ${box.height}`} className="fk-isle-art" aria-hidden>
      {defs}
      {ahead ? (
        // The farthest first: the nearer islands lie over it.
        ahead
          .slice(0, AHEAD.length)
          .map((n, i) => {
            const { x, y, s, stones } = AHEAD[i];
            return (
              <g key={n} className="fk-ahead" data-n={i + 1} style={{ "--i": i } as CSSProperties}>
                {stones.map(([sx, sy], k) => (
                  <circle key={k} cx={sx} cy={sy} r={5.5 - i * 0.9} className={i === 0 ? "fk-stone-next" : "fk-stone"} style={{ animationDelay: `${k * 0.22}s` }} />
                ))}
                <g className="fk-path-float" data-near style={{ animationDelay: `${-i * 1.9}s` }}>
                  <g opacity={1 - i * 0.12}>{land(f, x, y, s, dayThings(f, n))}</g>
                  {i > 0 && cloudShape(f, x - 6, y + 92 * s, s * 1.5)}
                </g>
              </g>
            );
          })
          .reverse()
      ) : (
        // Two far ones, clear of the first tree and of Cloudy.
        <g className="fk-isle-far">
          {land(f, 36, 40, 0.24, <g transform="translate(0 -6) scale(1.3)">{pine(f)}</g>)}
          {land(f, 346, 48, 0.23, <g transform="translate(0 -6) scale(1.4)">{tree(f, "bloom")}</g>)}
        </g>
      )}
      {ahead && (
        <>
          <g className="fk-path-cloud" data-near>{cloudShape(f, 36, 74, 0.42)}</g>
          {/* It sways to the left: what stands beside the drawing is text. */}
          <g className="fk-path-cloud" data-near style={{ animationDelay: "-5s", "--sway": "-26px" } as CSSProperties}>{cloudShape(f, 366, -36, 0.36)}</g>
        </>
      )}
      <g className="fk-isle-now">
      {land(
        f,
        195,
        172,
        1.1,
        <>
          {DAYS.filter(([after]) => days >= after).map(([after, ...rest]) => put(f, rest, `day${after}`))}
          {him && (
            <g transform="translate(-73 -108)">
              <g key={turn} className={`fk-isle-him ${turn ? "fk-puff-in" : ""}`}>
                <g data-act={act} className="fk-isle-act">
                  <ActLayer act={act} back width={146} height={134} />
                  <g className="fk-him">
                    <CloudySoft face={face} form={form} hands={HANDS_OF[act]} width={146} height={134} />
                  </g>
                  <ActLayer act={act} width={146} height={134} />
                </g>
              </g>
            </g>
          )}
          {TODAY.slice(0, shown).map((x, i) => put(f, x, `today${i}`, i === shown - 1))}
        </>,
      )}
      </g>
    </svg>
  );
}

/** Round an area's landmark, in the order they come; the first four stand behind it. */
const AROUND: Thing[] = [
  [-92, -10, 0.9, (f) => tree(f, "grass")],
  [94, -8, 0.8, pine],
  [-52, -24, 0.7, pine],
  [58, -22, 0.75, (f) => tree(f, "bloom")],
  [-112, 18, 0.8, (f) => flower(f, "bloom")],
  [112, 18, 0.8, (f) => flower(f, "gold")],
  [-68, 32, 0.7, mushroom],
  [70, 32, 0.8, (f) => flower(f, "bloom")],
  [-28, 40, 0.75, (f) => flower(f, "gold")],
  [28, 40, 0.6, mushroom],
];
const BEHIND = 4;

/**
 * One skill area as an island. `n`: 0 to 10, its best level ever ÷ 10 (`branchesOf`), so it never gets emptier; null,
 * no level yet: a sprout. Things from `from` on are new and grow in.
 */
export function AreaIsle({ area, n, from = Infinity, className }: { area: Area; n: number | null; from?: number; className?: string }) {
  const [f, defs] = useFills();
  const around = AROUND.slice(0, n ?? 0).map((x, i) => put(f, x, `${i}`, i >= from));
  return (
    <svg viewBox="-160 -118 320 276" className={className} aria-hidden>
      {defs}
      {land(
        f,
        0,
        0,
        1,
        n === null ? (
          put(f, [0, 10, 1.3, sprout], "sprout")
        ) : (
          <>
            {around.slice(0, BEHIND)}
            {area !== "access" && put(f, [0, 8, 1, LANDMARK[area]], "landmark")}
            {around.slice(BEHIND)}
          </>
        ),
      )}
    </svg>
  );
}

/** One plan day's island on the path (B238). `him`: Cloudy will stand on it. Its ground lies 118 / 276 from the top. */
export function DayIsle({ n, him, done, className }: { n: number; him?: boolean; done?: boolean; className?: string }) {
  const [f, defs] = useFills();
  return (
    <svg viewBox="-160 -118 320 276" className={className} aria-hidden>
      {defs}
      {land(f, 0, 0, 1, dayThings(f, n, { him, done }))}
    </svg>
  );
}

/** What drifts beside the 28 days (DayPath.tsx): a far wood, a far village, a balloon that has come loose. */
const FAR: Record<"wood" | "village" | "balloon" | "kite", { box: string; draw: (f: Fill) => ReactNode }> = {
  wood: { box: "-160 -118 320 276", draw: (f) => land(f, 0, 0, 1, <>{put(f, [-70, 0, 1.2, pine], "a")}{put(f, [66, 2, 1.35, pine], "b")}{put(f, [0, 16, 1.6, pine], "c")}</>) },
  village: { box: "-160 -118 320 276", draw: (f) => land(f, 0, 0, 1, <>{put(f, [-66, 2, 1.05, house], "a")}{put(f, [84, -4, 1.1, (g) => tree(g, "grass")], "b")}{put(f, [22, 20, 1.15, house], "c")}</>) },
  balloon: { box: "-34 -118 68 124", draw: LANDMARK.speed },
  // A kite of two soft halves, with a tail of three bows.
  kite: {
    box: "-46 -66 92 150",
    draw: (f) => (
      <g transform="rotate(14)">
        <path d="M0 -58Q6 -58 10 -52L36 -14Q40 -8 36 -2L6 36Q0 42 -6 36L-36 -2Q-40 -8 -36 -14L-10 -52Q-6 -58 0 -58Z" fill={f("gold")} />
        <path d="M0 -58Q6 -58 10 -52L36 -14Q40 -8 36 -2L6 36Q0 42 0 38Z" fill={f("roof")} />
        <path d="M0 38Q10 50 0 60T0 82" stroke="var(--pic-pine2)" strokeWidth="4" fill="none" strokeLinecap="round" />
        {circle(4, 50, 6, f("bloom"))}
        {circle(-2, 66, 5, f("pine"))}
      </g>
    ),
  },
};
export function Far({ kind, width }: { kind: keyof typeof FAR; width: number }) {
  const [f, defs] = useFills();
  return (
    <svg viewBox={FAR[kind].box} width={width} className="block h-auto" aria-hidden>
      {defs}
      {FAR[kind].draw(f)}
    </svg>
  );
}

/** A finished island's star, soft like everything here (never the phone's own ⭐, which looks different on each). */
export function Star({ size = 34, className = "" }: { size?: number; className?: string }) {
  const [f, defs] = useFills();
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden>
      {defs}
      <path d="M24 7L29.2 18.3L41.5 19.7L32.4 28.1L34.9 40.3L24 34.2L13.1 40.3L15.6 28.1L6.5 19.7L18.8 18.3Z" fill={f("gold")} stroke={f("gold")} strokeWidth="6" strokeLinejoin="round" />
      <ellipse cx="18.5" cy="17" rx="5" ry="3.4" transform="rotate(-38 18.5 17)" fill="rgba(var(--shine), .75)" />
    </svg>
  );
}

/** Land only, for what stands on it: a level's picture on the child's map, a child's avatar. */
export function BareIsle({ className, style }: { className?: string; style?: CSSProperties }) {
  const [f, defs] = useFills();
  return (
    <svg viewBox="-154 -46 308 202" className={className} style={style} aria-hidden>
      {defs}
      {land(f, 0, 0, 1)}
    </svg>
  );
}
