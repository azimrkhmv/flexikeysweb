import { useId, type ReactNode } from "react";
import { CloudySoft, type SoftFace } from "./CloudySoft";

// The child's island (Cloud Islands, chosen 23 Dec 2026): a small world in the sky with Cloudy on it. Soft round things
// only, light at the top left, no outlines and no sharp corners. Colours: the picture tokens (lib/theme.ts). No image
// files. Nothing moves by itself; the newest thing grows once when the page opens (`.fk-grow` in globals.css).

const BALLS = ["grass", "pine", "bloom", "roof", "gold", "soil", "bark", "milk"] as const;
type Ball = (typeof BALLS)[number];
type Fill = (b: Ball) => string;

const circle = (x: number, y: number, r: number, fill: string) => <circle cx={x} cy={y} r={r} fill={fill} />;

// Every thing stands on 0,0.
const tree = (f: Fill, top: Ball) => (
  <>
    <rect x="-6" y="-38" width="12" height="40" rx="6" fill={f("bark")} />
    {circle(-18, -52, 22, f(top))}
    {circle(18, -54, 22, f(top))}
    {circle(0, -74, 26, f(top))}
  </>
);
const pine = (f: Fill) => (
  <>
    <rect x="-5" y="-20" width="10" height="22" rx="5" fill={f("bark")} />
    <ellipse cy="-28" rx="27" ry="17" fill={f("pine")} />
    <ellipse cy="-48" rx="21" ry="16" fill={f("pine")} />
    <ellipse cy="-66" rx="14" ry="14" fill={f("pine")} />
  </>
);
const house = (f: Fill) => (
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
const flower = (f: Fill, petals: Ball) => (
  <>
    <path d="M0 0Q4 -16 0 -30" stroke="var(--pic-pine2)" strokeWidth="5" fill="none" strokeLinecap="round" />
    {[0, 72, 144, 216, 288].map((a) => (
      <circle key={a} cy="-10" r="9" fill={f(petals)} transform={`translate(0 -36) rotate(${a})`} />
    ))}
    {circle(0, -36, 7, f(petals === "gold" ? "roof" : "gold"))}
  </>
);

type Thing = [x: number, y: number, scale: number, draw: (f: Fill) => ReactNode];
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

/** `days`: earlier days with something done; `today`: tasks finished today. */
export function Island({ days, today, face = "calm" }: { days: number; today: number; face?: SoftFace }) {
  const id = `i${useId().replace(/[^\w-]/g, "")}`;
  const f: Fill = (b) => `url(#${id}-${b})`;
  const shown = Math.min(today, TODAY.length);
  const thing = ([x, y, s, draw]: Thing, key: string, fresh = false) => (
    <g key={key} data-thing={key} transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={fresh ? "fk-grow" : undefined}>{draw(f)}</g>
    </g>
  );
  const land = (x: number, y: number, s: number, things: ReactNode) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-148 4C-146 70 -92 82 -70 112C-50 140 -28 152 0 152C30 152 50 138 72 110C94 82 146 70 148 4Z" fill={f("soil")} />
      <path d="M-150 0C-150 44 -126 46 -116 34C-104 62 -76 62 -66 38C-54 72 -20 70 -10 44C4 66 34 66 44 38C56 62 86 60 94 34C108 54 150 44 150 0Z" fill={f("grass")} />
      <ellipse rx="150" ry="42" fill={f("grass")} />
      <ellipse cx="-16" cy="-8" rx="112" ry="25" fill="rgba(var(--shine), .2)" />
      {things}
    </g>
  );
  return (
    <svg viewBox="0 0 390 330" className="fk-isle-art" aria-hidden>
      <defs>
        {BALLS.map((b) => (
          <radialGradient key={b} id={`${id}-${b}`} cx=".5" cy=".5" r=".64" fx=".33" fy=".22">
            {[0, 0.5, 1].map((at, i) => (
              <stop key={at} offset={at} stopColor={`var(--pic-${b}${i + 1})`} />
            ))}
          </radialGradient>
        ))}
      </defs>
      {land(48, 74, 0.27, <g transform="translate(0 -6) scale(1.3)">{pine(f)}</g>)}
      {land(346, 48, 0.23, <g transform="translate(0 -6) scale(1.4)">{tree(f, "bloom")}</g>)}
      {land(
        195,
        172,
        1.1,
        <>
          {DAYS.filter(([after]) => days >= after).map(([after, ...rest]) => thing(rest, `day${after}`))}
          <g transform="translate(-73 -108)">
            <CloudySoft face={face} wave={face === "calm"} width={146} height={134} />
          </g>
          {TODAY.slice(0, shown).map((x, i) => thing(x, `today${i}`, i === shown - 1))}
        </>,
      )}
    </svg>
  );
}
