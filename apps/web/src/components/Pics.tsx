import { useId, type ReactNode } from "react";

// The small pictures of the Buddy look (B173), drawn here as soft round things: light at the top left, shade at the
// bottom right, no outlines. Decoration next to a word, never the only name of a thing. Colours: --pic-* (lib/theme.ts).

type Fill = (colour: string) => string;
const f = (c: string) => `var(--pic-${c})`;
const line = (d: string, colour: string, width: number) => <path d={d} fill="none" stroke={f(colour)} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
const shine = (x: number, y: number, rx: number, ry: number, turn = -30) => <ellipse cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} fill={f("paper1")} opacity="0.6" />;

/** colours = the gradients a picture uses ("gold" = gold1, gold2, gold3). */
const PICS = {
  hand: {
    colours: ["skin"],
    draw: (g) => (
      <>
        <g fill="none" stroke={g("skin")} strokeLinecap="round" strokeWidth="15">
          <path d="M33 56 L27 27" />
          <path d="M47 50 L45 15" />
          <path d="M61 51 L64 18" />
          <path d="M74 58 L82 33" />
          <path d="M34 80 L13 60" />
        </g>
        <path d="M26 54 Q54 40 82 54 Q84 94 56 95 Q30 95 26 76Z" fill={g("skin")} />
        {line("M38 70 Q52 60 68 68 M42 82 Q50 76 58 78", "skin3", 3)}
        {[[27, 27], [45, 15], [64, 18], [82, 33]].map(([x, y]) => (
          <circle key={x} cx={x - 1} cy={y - 1} r="3.6" fill={f("paper1")} opacity="0.6" />
        ))}
      </>
    ),
  },
  pad: {
    colours: ["violet", "gold", "pink"],
    draw: (g) => (
      <>
        <path d="M28 25 H72 C89 25 97 50 97 69 C97 88 80 89 73 78 L67 69 H33 L27 78 C20 89 3 88 3 69 C3 50 11 25 28 25Z" fill={g("violet")} />
        {line("M30 38 V54 M22 46 H38", "paper1", 7)}
        <circle cx="76" cy="41" r="5.6" fill={g("gold")} />
        <circle cx="66" cy="51" r="5.6" fill={g("pink")} />
        {shine(20, 35, 4, 8, 48)}
      </>
    ),
  },
  plan: {
    colours: ["paper", "pink", "leaf"],
    draw: (g) => (
      <>
        <rect x="10" y="16" width="80" height="76" rx="18" fill={g("paper")} />
        <path d="M10 40 V34 Q10 16 28 16 H72 Q90 16 90 34 V40Z" fill={g("pink")} />
        {line("M32 9 V22 M68 9 V22", "paper3", 8)}
        <circle cx="50" cy="66" r="17" fill={g("leaf")} />
        {line("M42 66 L48 72 L59 60", "paper1", 5.5)}
      </>
    ),
  },
  chat: {
    colours: ["blue"],
    draw: (g) => (
      <>
        <path d="M30 14 H70 Q94 14 94 38 V50 Q94 74 70 74 H50 L30 91 Q25 94 25 87 V73 Q6 70 6 50 V38 Q6 14 30 14Z" fill={g("blue")} />
        {[30, 50, 70].map((x) => (
          <circle key={x} cx={x} cy="45" r="6" fill={f("paper1")} />
        ))}
        {shine(22, 27, 4, 8, 50)}
      </>
    ),
  },
  star: {
    colours: ["gold"],
    draw: (g) => (
      <>
        <path d="M44 11 Q50 2 56 11 L65 29 L86 33 Q96 36 89 44 L74 59 L78 81 Q78 91 68 88 L50 78 L32 88 Q22 91 22 81 L26 59 L11 44 Q4 36 14 33 L35 29Z" fill={g("gold")} />
        {shine(38, 36, 4, 9, 40)}
      </>
    ),
  },
  clock: {
    colours: ["blue", "paper"],
    draw: (g) => (
      <>
        <circle cx="50" cy="52" r="42" fill={g("blue")} />
        <circle cx="50" cy="52" r="30" fill={g("paper")} />
        {line("M50 35 V53 L62 60", "dark", 6)}
        {shine(24, 30, 4, 9, 46)}
      </>
    ),
  },
  flame: {
    colours: ["gold", "pink"],
    draw: (g) => (
      <>
        <path d="M52 5 C56 24 84 34 84 62 C84 82 69 95 50 95 C31 95 16 82 16 62 C16 48 24 40 30 30 C33 38 37 41 42 42 C38 28 42 14 52 5Z" fill={g("pink")} />
        <path d="M51 48 C54 58 66 62 66 74 C66 84 59 90 50 90 C41 90 34 84 34 74 C34 64 46 60 51 48Z" fill={g("gold")} />
        {shine(29, 54, 4, 9, 20)}
      </>
    ),
  },
} satisfies Record<string, { colours: string[]; draw: (g: Fill) => ReactNode }>;
export type PicId = keyof typeof PICS;

export function Pic({ id, className = "" }: { id: PicId; className?: string }) {
  const key = `p${useId().replace(/[^\w-]/g, "")}`;
  const { colours, draw } = PICS[id];
  return (
    <svg viewBox="0 0 100 100" className={`block ${className}`} aria-hidden>
      {colours.map((c) => (
        <radialGradient key={c} id={`${key}-${c}`} gradientUnits="userSpaceOnUse" cx="50" cy="50" r="62" fx="32" fy="24">
          <stop offset="0" stopColor={f(`${c}1`)} />
          <stop offset="0.52" stopColor={f(`${c}2`)} />
          <stop offset="1" stopColor={f(`${c}3`)} />
        </radialGradient>
      ))}
      {draw((c) => `url(#${key}-${c})`)}
    </svg>
  );
}
