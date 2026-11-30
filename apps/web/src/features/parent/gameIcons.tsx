import type { ReactNode } from "react";

/**
 * B140 (Update 5 spec 5): one small picture per game kind for the plan's tiles, made of simple shapes in the scheme's
 * calm colours (tokens only: the primary, the three sparkle colours, the scheme's trees and white). No art from
 * outside, no emoji, nothing orange. A game without a picture gets the neutral star (`GameIcon` falls back to it).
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

const ICONS: Record<string, ReactNode> = {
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
};

/** The neutral star of a game without its own picture. */
const FALLBACK = <polygon points={star(24, 25, 15)} fill="var(--muted)" opacity=".45" />;

export const hasGameIcon = (kind: string) => kind in ICONS;

export function GameIcon({ kind, size = 48 }: { kind: string; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden data-game-icon={hasGameIcon(kind) ? kind : "star"}>
      {ICONS[kind] ?? FALLBACK}
    </svg>
  );
}
