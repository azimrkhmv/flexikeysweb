import type { ReactNode } from "react";
import type { GameKind } from "@/lib/types";

/**
 * B140 (Update 5 spec 5): one small picture per game kind for the plan's tiles, made of simple shapes in the scheme's
 * calm colours (tokens only: the primary, the three sparkle colours, the scheme's trees and white). No art from
 * outside, no emoji, nothing orange. Every game has its own (B247); the neutral star is for a kind from a newer server.
 * Every picture is a 48 × 48 drawing; it is decoration (the tile names the game in words).
 */
const P = "var(--accentText)";
const Y = "var(--spark1)";
const L = "var(--spark2)";
const K = "var(--spark3)";
const G = "var(--tree1)";
const W = "rgb(var(--shine))";
const I = "var(--ink)";

/** A five-point star centred on (x, y) with outer radius r. */
const star = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const d = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`;
  }).join(" ");
const cloud = (fill: string) => (
  <g fill={fill}>
    <circle cx="17" cy="28" r="8" />
    <circle cx="26" cy="22" r="10" />
    <circle cx="34" cy="29" r="7" />
    <rect x="10" y="27" width="31" height="10" rx="5" />
  </g>
);

const flash = <path d="M28 4L15 26h8l-3 18 14-25h-8.5l2.5-15z" fill={Y} stroke={W} strokeWidth="2" strokeLinejoin="round" />;

const ICONS: Record<GameKind, ReactNode> = {
  // Saralash: a circle, a triangle and a square.
  sort: (
    <>
      <circle cx="11" cy="31" r="7" fill={P} />
      <path d="M24 17l8 14H16z" fill={K} />
      <rect x="31" y="24" width="13" height="13" rx="2.5" fill={Y} />
    </>
  ),
  // Bir xilini topish: two equal stars.
  find_same: (
    <>
      <polygon points={star(14, 25, 10)} fill={Y} />
      <polygon points={star(34, 25, 10)} fill={Y} />
    </>
  ),
  // Nuqtalar boʻylab chizish: a dotted line ending in a dot.
  trace: (
    <>
      <path d="M6 37C12 14 26 40 36 15" fill="none" stroke={P} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="0.1 7.5" />
      <circle cx="37" cy="13" r="4.5" fill={K} />
    </>
  ),
  dots: (
    <>
      <path d="M10 34L24 12L38 34" fill="none" stroke={L} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="34" r="4" fill={P} />
      <circle cx="24" cy="12" r="4" fill={P} />
      <circle cx="38" cy="34" r="4" fill={P} />
    </>
  ),
  path: <path d="M5 32q9.5-16 19 0t19 0" fill="none" stroke={P} strokeWidth="6" strokeLinecap="round" />,
  light_path: (
    <>
      <polygon points={star(10, 32, 6)} fill={Y} />
      <polygon points={star(24, 18, 8)} fill={Y} />
      <polygon points={star(38, 32, 6)} fill={L} />
    </>
  ),
  color: (
    <>
      <circle cx="24" cy="24" r="16" fill={L} />
      <circle cx="17" cy="20" r="4" fill={Y} />
      <circle cx="27" cy="16" r="4" fill={K} />
      <circle cx="31" cy="26" r="4" fill={P} />
      <circle cx="20" cy="31" r="4" fill={W} />
    </>
  ),
  paint: (
    <>
      <rect x="21" y="6" width="6" height="22" rx="3" fill={L} />
      <path d="M17 28h14v4q0 10-7 10t-7-10z" fill={P} />
    </>
  ),
  scene: (
    <>
      <path d="M24 40V22" stroke={G} strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="16" cy="20" rx="9" ry="5" fill={G} transform="rotate(-25 16 20)" />
      <ellipse cx="32" cy="16" rx="9" ry="5" fill={G} transform="rotate(25 32 16)" />
      <rect x="10" y="38" width="28" height="4" rx="2" fill={Y} />
    </>
  ),
  listen_pick: (
    <>
      <path d="M8 19h7l9-8v26l-9-8H8z" fill={P} />
      <path d="M30 18q5 6 0 12M35 13q9 11 0 22" fill="none" stroke={L} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  sentence: (
    <>
      <path d="M8 10h32a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H20l-8 7v-7H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill={L} />
      <path d="M12 18h22M12 25h14" stroke={W} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  missing: (
    <>
      <rect x="5" y="17" width="12" height="12" rx="2.5" fill={P} />
      <rect x="19" y="17" width="12" height="12" rx="2.5" fill={Y} />
      <rect x="33" y="17" width="11" height="12" rx="2.5" fill="none" stroke={I} strokeWidth="2" strokeDasharray="3 3" />
    </>
  ),
  sequence: (
    <>
      <circle cx="9" cy="24" r="5.5" fill={P} />
      <circle cx="24" cy="24" r="5.5" fill={L} />
      <circle cx="39" cy="24" r="5.5" fill={K} />
      <path d="M9 36h28l-4-4M37 36l-4 4" fill="none" stroke={I} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".5" />
    </>
  ),
  story: (
    <>
      <path d="M24 14q-8-5-18-3v25q10-2 18 3z" fill={Y} />
      <path d="M24 14q8-5 18-3v25q-10-2-18 3z" fill={L} />
    </>
  ),
  count: (
    <>
      <rect x="10" y="10" width="28" height="28" rx="7" fill={L} />
      <circle cx="18" cy="18" r="3" fill={W} />
      <circle cx="24" cy="24" r="3" fill={W} />
      <circle cx="30" cy="30" r="3" fill={W} />
    </>
  ),
  type: (
    <>
      <rect x="5" y="14" width="38" height="22" rx="5" fill={P} />
      <path d="M11 21h2M17 21h2M23 21h2M29 21h2M35 21h2M14 29h20" stroke={W} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  maze: (
    <>
      <rect x="7" y="7" width="34" height="34" rx="6" fill="none" stroke={P} strokeWidth="3" />
      <rect x="15" y="15" width="18" height="18" rx="4" fill="none" stroke={L} strokeWidth="3" />
      <circle cx="24" cy="24" r="3" fill={K} />
    </>
  ),
  puzzle: <path d="M10 14h9a4 4 0 1 1 8 0h9v9a4 4 0 1 1 0 8v9H27a4 4 0 1 0-8 0h-9V31a4 4 0 1 0 0-8z" fill={L} />,
  find_cloudy: (
    <>
      {cloud(W)}
      <polygon points={star(39, 13, 5)} fill={Y} />
    </>
  ),
  grow_cloudy: (
    <>
      {cloud(W)}
      <path d="M24 39q-4-5 0-9 4 4 0 9z" fill={P} />
    </>
  ),
  // B247: the games that came with the levels and the mixed days.
  odd_one_out: (
    <>
      <circle cx="14" cy="14" r="7" fill={L} />
      <circle cx="34" cy="14" r="7" fill={L} />
      <circle cx="14" cy="34" r="7" fill={L} />
      <polygon points={star(34, 34, 10)} fill={Y} />
    </>
  ),
  track_fish: (
    <>
      <path d="M18 26L6 16v20z" fill={K} />
      <path d="M13 26q14-17 30 0q-16 17-30 0z" fill={P} />
      <circle cx="33" cy="23" r="2.5" fill={W} />
      <circle cx="41" cy="11" r="3" fill={L} />
      <circle cx="33" cy="7" r="2" fill={L} />
    </>
  ),
  which_way: (
    <>
      <path d="M8 16h28M28 8l8 8-8 8" fill="none" stroke={P} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 35H14M21 28l-7 7 7 7" fill="none" stroke={L} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  card_pairs: (
    <>
      <rect x="5" y="11" width="18" height="26" rx="4" fill={L} transform="rotate(-8 14 24)" />
      <rect x="25" y="11" width="18" height="26" rx="4" fill={P} transform="rotate(8 34 24)" />
      <polygon points={star(14, 24, 6)} fill={Y} />
      <polygon points={star(34, 24, 6)} fill={Y} />
    </>
  ),
  shopping_list: (
    <>
      <rect x="10" y="6" width="28" height="36" rx="5" fill={W} />
      <circle cx="17" cy="15" r="3" fill={K} />
      <circle cx="17" cy="24" r="3" fill={Y} />
      <circle cx="17" cy="33" r="3" fill={G} />
      <path d="M24 15h8M24 24h8M24 33h5" stroke={P} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  // Yana oʻshami?: the same picture as before.
  n_back: (
    <>
      <rect x="4" y="21" width="17" height="17" rx="4" fill={L} />
      <rect x="27" y="21" width="17" height="17" rx="4" fill={L} />
      <circle cx="12.5" cy="29.5" r="4" fill={Y} />
      <circle cx="35.5" cy="29.5" r="4" fill={Y} />
      <path d="M35 15q-11-9-22 0M13 8.5V15h6.5" fill="none" stroke={P} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // Kim nima buyurtma qildi: a plate, a fork and a knife.
  pairs_recall: (
    <>
      <circle cx="24" cy="25" r="12" fill={W} />
      <circle cx="24" cy="25" r="7" fill={K} />
      <path d="M4 11v6a3 3 0 0 0 6 0v-6M7 11v27M41 38V11q-4 4-4 13h4" fill="none" stroke={P} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  switch_sort: (
    <>
      <circle cx="11" cy="24" r="7.5" fill={K} />
      <rect x="29.5" y="16.5" width="15" height="15" rx="3.5" fill={Y} />
      <path d="M12 11.5q12-10 23 0.5M35 4.5V12h-7.5M36 36.5q-12 10-23-0.5M13 43.5V36h7.5" fill="none" stroke={P} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // Teskari kun: half a sun, half the night.
  opposite: (
    <>
      <path d="M24 10a14 14 0 0 0 0 28z" fill={Y} />
      <path d="M24 10a14 14 0 0 1 0 28z" fill={P} />
      <path d="M4 24h1M8.5 9.5l1 1M8.5 38.5l1-1" stroke={Y} strokeWidth="3.5" strokeLinecap="round" />
      <polygon points={star(31, 24, 5)} fill={W} />
    </>
  ),
  secret_rule: (
    <>
      <circle cx="14" cy="11" r="6" fill={K} />
      <path d="M34 4l7 12H27z" fill={Y} />
      <rect x="6" y="14" width="36" height="28" rx="6" fill={P} />
      <path d="M19.5 24.5a4.5 4.5 0 1 1 6.6 4q-2.1 1.1-2.1 3" fill="none" stroke={W} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="24" cy="37" r="2.1" fill={W} />
    </>
  ),
  // Keyingisi nima?: beads on a string and the empty place.
  next_pattern: (
    <>
      <path d="M4 7c1 34 32 34 38 12" fill="none" stroke={L} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="7.5" cy="19" r="6.5" fill={P} />
      <path d="M17.5 23l7.5 13H10z" fill={Y} />
      <circle cx="32" cy="29" r="6.5" fill={P} />
      <circle cx="41" cy="13" r="5.7" fill="none" stroke={I} strokeWidth="2" strokeDasharray="3 2.95" />
    </>
  ),
  shadow_match: (
    <>
      <polygon points={star(31, 30, 13)} fill={I} opacity=".35" />
      <polygon points={star(18, 18, 13)} fill={Y} />
    </>
  ),
  balance: (
    <>
      <path d="M24 8v30M16 40h16M9 13h30" stroke={P} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M9 13L4 27h10zM39 13l-5 14h10z" fill="none" stroke={P} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M2 26h14a7 7 0 0 1-14 0z" fill={Y} />
      <path d="M32 26h14a7 7 0 0 1-14 0z" fill={K} />
    </>
  ),
  pipes: (
    <>
      <path d="M5 14h17a8 8 0 0 1 8 8v8" fill="none" stroke={L} strokeWidth="9" />
      <rect x="3" y="7" width="6" height="14" rx="2" fill={P} />
      <rect x="23" y="26" width="14" height="6" rx="2" fill={P} />
      <path d="M30 35q-6 6 0 10 6-4 0-10z" fill={P} />
    </>
  ),
  logic_houses: (
    <>
      <path d="M3 26l10-10 10 10z" fill={K} />
      <path d="M6 26h14v14H6z" fill={Y} />
      <path d="M20 21L33 8l13 13z" fill={P} />
      <path d="M24 21h18v19H24z" fill={L} />
      <path d="M10.5 40v-8h5v8zM30 40V30h6v10z" fill={W} />
    </>
  ),
  rhyme: (
    <>
      <path d="M17 35V14l20-5v21" fill="none" stroke={P} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="12.5" cy="35" rx="6" ry="4.8" fill={K} />
      <ellipse cx="32.5" cy="30" rx="6" ry="4.8" fill={Y} />
    </>
  ),
  word_builder: (
    <>
      <rect x="15.5" y="5" width="17" height="17" rx="4" fill={K} />
      <rect x="6" y="25" width="17" height="17" rx="4" fill={P} />
      <rect x="25" y="25" width="17" height="17" rx="4" fill={L} />
      <path d="M20 18l4-9 4 9M21.6 15h4.8M12 29v9h6M29.5 29.5h8M33.5 29.5V38" fill="none" stroke={W} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // Aytganimni qil: somebody hears it and does it.
  do_what_i_say: (
    <>
      <circle cx="13" cy="25" r="6.5" fill={Y} />
      <path d="M3 43a10 10 0 0 1 20 0z" fill={Y} />
      <path d="M24 5h16a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H30l-6 6v-6a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z" fill={P} />
      <path d="M26 15l4.5 4.5L38 11" fill="none" stroke={W} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  more_less: (
    <>
      <circle cx="10" cy="24" r="6" fill={K} />
      <path d="M21 11v26" stroke={I} strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 5" opacity=".6" />
      {[[30, 15], [42, 15], [36, 24], [30, 33], [42, 33]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="4.4" fill={P} />
      ))}
    </>
  ),
  number_line: (
    <>
      <path d="M5 35h38M9 30v10M19 30v10M29 30v10M39 30v10" stroke={P} strokeWidth="3" strokeLinecap="round" />
      <path d="M29 26l-6-8.5a7.5 7.5 0 1 1 12 0z" fill={K} />
      <circle cx="29" cy="13" r="2.8" fill={W} />
    </>
  ),
  bazaar: (
    <>
      <path d="M9 22v19M39 22v19" stroke={P} strokeWidth="3" strokeLinecap="round" />
      <rect x="6" y="30" width="36" height="8" rx="2.5" fill={Y} />
      <path d="M10 7h28l6 12a5 5 0 0 1-10 0 5 5 0 0 1-10 0 5 5 0 0 1-10 0 5 5 0 0 1-10 0z" fill={K} />
      <path d="M17 7h7v12a5 5 0 0 1-10 0zM31 7h7l6 12a5 5 0 0 1-10 0z" fill={W} />
    </>
  ),
  missing_number: (
    <>
      <rect x="3" y="15" width="13" height="18" rx="3.5" fill={P} />
      <rect x="18.5" y="16" width="11" height="16" rx="3" fill="none" stroke={I} strokeWidth="2" strokeDasharray="3 3" />
      <rect x="32" y="15" width="13" height="18" rx="3.5" fill={L} />
      <path d="M8 21l2.2-1.6V29M36 19.8h4.6l-2.6 3.4a2.9 2.9 0 1 1-2.2 4.6" fill="none" stroke={W} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // The three quick games: a flash, or a star that flies by.
  quick_snap: (
    <>
      <rect x="4" y="12" width="16" height="25" rx="4" fill={L} />
      <rect x="28" y="12" width="16" height="25" rx="4" fill={L} />
      {flash}
    </>
  ),
  fast_sort: (
    <>
      <circle cx="10" cy="33" r="7.5" fill={P} />
      <rect x="30" y="25" width="15" height="15" rx="3.5" fill={K} />
      {flash}
    </>
  ),
  tap_star: (
    <>
      <path d="M5 42l9-9M5 28l6-6M20 43l6-6" stroke={L} strokeWidth="3.5" strokeLinecap="round" />
      <polygon points={star(30, 18, 14)} fill={Y} />
    </>
  ),
};

/** The neutral star of a game this version does not know. */
const FALLBACK = <polygon points={star(24, 25, 15)} fill="var(--muted)" opacity=".45" />;

export const hasGameIcon = (kind: string) => kind in ICONS;

export function GameIcon({ kind, size = 48 }: { kind: string; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden data-game-icon={hasGameIcon(kind) ? kind : "star"}>
      {ICONS[kind as GameKind] ?? FALLBACK}
    </svg>
  );
}
