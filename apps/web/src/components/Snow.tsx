"use client";

import type { CSSProperties } from "react";
import { useCloudyMoves } from "@/features/parent/cloudyStore";

/** Where each flake falls (% from the left), its size (px), how long one fall takes (s) and how far it drifts (px). */
const FLAKES: [left: number, size: number, time: number, drift: number][] = [
  [3, 22, 19, 30], [9, 17, 26, -20], [15, 28, 16, 36], [21, 18, 23, 24], [27, 19, 21, -28], [33, 17, 27, 18], [39, 25, 17, -34], [45, 18, 24, 26], [51, 21, 20, 32],
  [57, 17, 26, -18], [63, 28, 16, -36], [69, 18, 23, 22], [75, 19, 21, 30], [81, 17, 27, -24], [87, 25, 18, 28], [93, 18, 24, -22], [97, 21, 20, -30], [12, 17, 22, -26],
];

/** One arm of a flake, pointing up from the middle, as lines [x1, y1, x2, y2]; a line without length is a round dot. */
type Arm = [number, number, number, number][];
const BRANCHED: Arm = [[0, 0, 0, -10], [0, -5.6, 3, -8.4], [0, -5.6, -3, -8.4]];
const DOTTED: Arm = [[0, 0, 0, -6.4], [0, -10, 0, -10]];
const STAR: Arm = [[0, 0, 0, -10], [0, -4.4, 2.5, -5.9], [0, -4.4, -2.5, -5.9]];

/** The arm six times around, as one path. */
const flake = (arm: Arm) =>
  [0, 60, 120, 180, 240, 300].flatMap((deg) => {
    const a = (deg * Math.PI) / 180;
    const at = (x: number, y: number) => `${(x * Math.cos(a) - y * Math.sin(a)).toFixed(2)} ${(x * Math.sin(a) + y * Math.cos(a)).toFixed(2)}`;
    return arm.map(([x1, y1, x2, y2]) => `M${at(x1, y1)}L${at(x2, y2)}`);
  }).join("");
const SHAPES = [BRANCHED, DOTTED, STAR].map(flake);

/**
 * Snow behind the page in the winter holidays (B262): soft drawn flakes that fall, sway and slowly turn. Only
 * `data-season="winter"` shows it (lib/appearanceScript.ts sets it by the date), so nothing has to be taken away
 * afterwards. On the landing page, sign-in and the parent's pages; never on a child's screen, where moving things would
 * take the eyes off the game. Reduced motion and "Cloudy moves: Off": the flakes stand still.
 */
export function Snow() {
  const moves = useCloudyMoves();
  return (
    <div className="fk-snow print:hidden" data-still={moves ? undefined : ""} aria-hidden>
      {FLAKES.map(([left, size, time, drift], i) => (
        <i key={left} style={{ left: `${left}%`, width: size, height: size, "--drift": `${drift}px`, "--rest": `${(i * 37) % 94}vh`, animationDuration: `${time}s`, animationDelay: `${-((i * 7.3) % time)}s` } as CSSProperties}>
          <svg viewBox="-12 -12 24 24" style={{ rotate: `${(i * 23) % 60}deg`, "--turn": drift > 0 ? "360deg" : "-360deg", animationDuration: `${time * 1.5}s, ${3 + (i % 4) * 0.6}s` } as CSSProperties}>
            <path className="fk-snow-edge" d={SHAPES[i % 3]} />
            <path d={SHAPES[i % 3]} />
          </svg>
        </i>
      ))}
    </div>
  );
}
