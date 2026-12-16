"use client";

import { useId, type ReactNode } from "react";

// The small pictures of options E to H, drawn here as soft round things: light at the top left, shade at the bottom right,
// no outlines. The child's four (apple, cat, ball, fish) are the same things as on the site, where they are system emoji.

type Fill = (colour: string) => string;
const f = (c: string) => `var(--d-${c})`;
const line = (d: string, colour: string, width: number) => <path d={d} fill="none" stroke={f(colour)} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
const shine = (x: number, y: number, rx: number, ry: number, turn = -30) => <ellipse cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} fill={f("paper1")} opacity="0.6" />;

/** colours = the gradients a picture uses ("cat" = cat1, cat2, cat3). */
const PICS: Record<string, { colours: string[]; draw: (g: Fill) => ReactNode }> = {
  apple: {
    colours: ["apple", "leaf"],
    draw: (g) => (
      <>
        {line("M50 34 C49 24 52 17 57 11", "wood", 6)}
        <path d="M55 24 C57 10 73 4 87 8 C84 22 70 30 55 24Z" fill={g("leaf")} />
        <path d="M50 32 C40 22 11 22 11 53 C11 77 28 95 40 95 C46 95 46 92 50 92 C54 92 54 95 60 95 C72 95 89 77 89 53 C89 22 60 22 50 32Z" fill={g("apple")} />
        {shine(28, 45, 7, 12, 24)}
      </>
    ),
  },
  cat: {
    colours: ["cat", "pink", "paper"],
    draw: (g) => (
      <>
        <path d="M12 50 L15 15 Q16 7 24 12 L48 30Z M88 50 L85 15 Q84 7 76 12 L52 30Z" fill={g("cat")} />
        <path d="M20 37 L22 20 L37 30Z M80 37 L78 20 L63 30Z" fill={f("pink2")} opacity="0.75" />
        <ellipse cx="50" cy="59" rx="41" ry="35" fill={g("cat")} />
        {line("M50 28 V40 M39 30 L41 39 M61 30 L59 39", "cat3", 5)}
        <ellipse cx="50" cy="73" rx="20" ry="14" fill={g("paper")} />
        {[32, 68].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="56" rx="6" ry="7.5" fill={f("dark")} />
            <circle cx={x + 2} cy="53" r="2.4" fill={f("paper1")} />
          </g>
        ))}
        <path d="M45 66 Q50 63 55 66 Q54 71 50 72 Q46 71 45 66Z" fill={f("pink3")} />
        {line("M50 72 Q49 79 42 78 M50 72 Q51 79 58 78", "dark", 2.6)}
        {shine(27, 40, 5, 8, 40)}
      </>
    ),
  },
  ball: {
    colours: ["gold", "pink", "fish", "paper", "leaf"],
    draw: (g) => (
      <>
        <circle cx="50" cy="51" r="42" fill={g("paper")} />
        <path d="M44 34 C28 30 14 34 9 44 C7 60 12 74 24 84 C24 66 30 46 44 34Z" fill={g("fish")} />
        <path d="M44 34 C42 22 45 13 54 9 C72 10 86 22 91 40 C78 30 60 28 44 34Z" fill={g("gold")} />
        <path d="M44 34 C60 42 72 60 73 86 C64 93 50 95 41 92 C36 74 37 50 44 34Z" fill={g("pink")} />
        <circle cx="44" cy="34" r="7" fill={f("paper1")} />
        {shine(27, 27, 5, 10, 48)}
      </>
    ),
  },
  fish: {
    colours: ["fish", "gold"],
    draw: (g) => (
      <>
        <path d="M38 28 C44 10 62 10 72 16 C66 22 64 30 64 38Z M44 78 C48 92 60 92 68 88 C62 82 62 78 62 72Z" fill={g("gold")} />
        <path d="M64 52 C72 46 80 30 91 26 Q98 25 96 33 C93 44 93 60 96 71 Q98 79 91 78 C80 74 72 58 64 52Z" fill={g("gold")} />
        <path d="M5 53 C14 30 34 22 50 24 C66 26 76 42 78 53 C76 64 66 80 50 82 C34 84 14 76 5 53Z" fill={g("fish")} />
        <path d="M12 64 C24 80 44 84 60 76 C50 68 26 70 12 64Z" fill={f("paper1")} opacity="0.5" />
        <path d="M42 50 Q58 44 58 56 Q56 66 42 62 Q48 56 42 50Z" fill={g("gold")} />
        <circle cx="26" cy="46" r="8.5" fill={f("paper1")} />
        <circle cx="25" cy="47" r="5.2" fill={f("dark")} />
        <circle cx="27" cy="44.5" r="1.9" fill={f("paper1")} />
        {line("M12 60 Q18 63 22 59", "dark", 2.8)}
        {shine(44, 33, 4, 9, 76)}
      </>
    ),
  },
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
    colours: ["fish", "gold"],
    draw: (g) => (
      <>
        <path d="M30 14 H70 Q94 14 94 38 V50 Q94 74 70 74 H50 L30 91 Q25 94 25 87 V73 Q6 70 6 50 V38 Q6 14 30 14Z" fill={g("fish")} />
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
  film: {
    colours: ["pink"],
    draw: (g) => (
      <>
        <rect x="5" y="17" width="90" height="68" rx="20" fill={g("pink")} />
        <path d="M41 37 Q41 31 47 34 L66 47 Q70 51 66 54 L47 67 Q41 70 41 64Z" fill={f("paper1")} />
        {shine(20, 30, 4, 8, 50)}
      </>
    ),
  },
};

export function Pic({ id, className = "" }: { id: string; className?: string }) {
  const key = `p${useId().replace(/[^\w-]/g, "")}`;
  const { colours, draw } = PICS[id];
  return (
    <svg viewBox="0 0 100 100" className={`s-pic ${className}`} aria-hidden>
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

/** One picture tile of the child's game; the option styles `.s-tile`. */
export const PicTile = ({ id, label, state, onClick }: { id: string; label: string; state?: string; onClick: () => void }) => (
  <button type="button" className="s-tile" data-state={state} disabled={state === "tried"} aria-label={label} onClick={onClick}>
    <Pic id={id} />
  </button>
);
