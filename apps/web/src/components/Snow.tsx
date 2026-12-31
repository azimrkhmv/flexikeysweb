"use client";

import type { CSSProperties } from "react";
import { useCloudyMoves } from "@/features/parent/cloudyStore";

/** Where each flake falls (% from the left), its size (px), how long one fall takes (s) and how far it drifts (px). */
const FLAKES: [left: number, size: number, time: number, drift: number][] = [
  [3, 7, 17, 30], [9, 4, 22, -20], [15, 9, 14, 36], [21, 5, 20, 24], [27, 6, 18, -28], [33, 4, 24, 18], [39, 8, 15, -34], [45, 5, 21, 26], [51, 7, 17, 32],
  [57, 4, 23, -18], [63, 9, 14, -36], [69, 5, 20, 22], [75, 6, 18, 30], [81, 4, 24, -24], [87, 8, 16, 28], [93, 5, 21, -22], [97, 7, 18, -30], [12, 6, 19, -26],
];

/**
 * Snow behind the page in the winter holidays (B262). Only `data-season="winter"` shows it (lib/appearanceScript.ts sets
 * it by the date), so nothing has to be taken away afterwards. On the landing page, sign-in and the parent's pages;
 * never on a child's screen, where moving things would take the eyes off the game. Reduced motion and "Cloudy moves:
 * Off": the flakes stand still.
 */
export function Snow() {
  const moves = useCloudyMoves();
  return (
    <div className="fk-snow print:hidden" data-still={moves ? undefined : ""} aria-hidden>
      {FLAKES.map(([left, size, time, drift], i) => (
        <i key={left} style={{ left: `${left}%`, width: size, height: size, "--drift": `${drift}px`, "--rest": `${(i * 37) % 94}vh`, animationDuration: `${time}s`, animationDelay: `${-((i * 7.3) % time)}s` } as CSSProperties} />
      ))}
    </div>
  );
}
