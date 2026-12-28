"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PARTY, STEPS, useAntics, useSteps, type Step } from "@/components/antics";
import { BareIsle, DayIsle, Star } from "@/components/Island";
import { Mascot } from "@/components/Mascot";
import { SkyPath, type Stop } from "@/components/SkyPath";
import type { DayRun } from "@/lib/dayRun";
import { usePlay } from "./context";
import { KIND_EMOJI } from "./WorldMap";

/** He is glad on the island he has just finished, then he hops on to the next one. */
const CHEER_MS = 2300;
const GLAD = [STEPS.cheer];
/** An island's width, the way up to the next one (px), and how many islands show. */
const SIZES = [[196, 180, 4], [150, 140, 4], [116, 114, 4], [116, 114, 3], [96, 92, 3], [84, 78, 3], [84, 78, 2]] as const;

/**
 * B238: today's games as islands: before the first one (`hello`), between two games and at the end of the day. The game
 * just played gets its star, Cloudy cheers there and hops on; at the end of the day he does everything he can for joy
 * (B240). `at`: the next game's place; past the last game he reaches today's own island (the same one as on the
 * parent's path) and tomorrow's waits above in the clouds. No words, no numbers, and nothing to press.
 */
export function TodayPath({ run, at, hello, hat, tint }: { run: DayRun; at: number; hello?: boolean; hat?: string; tint?: string }) {
  const [gone, setGone] = useState(at === 0);
  useEffect(() => {
    if (gone) return;
    const id = setTimeout(() => setGone(true), CHEER_MS);
    return () => clearTimeout(id);
  }, [gone]);
  // Only what fits: the island he comes from, and what lies ahead. The words and the button stand under the path, or
  // beside it on a low, wide screen (`short` in globals.css).
  const [[wide, room]] = useState(() => {
    if (typeof window === "undefined") return [360, 480];
    const { innerWidth: w, innerHeight: h } = window;
    return [w, h - 110 - (w > h && h <= 820 ? 0 : 250)];
  });
  const [size, step, many] = SIZES.find(([w, up, n]) => w * 2.9 <= wide && w * 0.89 + 32 + up * (n - 1) <= room) ?? SIZES[SIZES.length - 1];
  const rise = Math.round((size * 118) / 320);
  const over = at >= run.games.length;
  const calm = !!usePlay().support?.calm;
  const trick = useAntics(!calm && gone && !over, hello);
  const party = useSteps(over && gone ? PARTY : GLAD, !calm);
  const him: Step = gone && !over ? trick : party;
  const isle = (what: ReactNode, star?: "new" | "old") => (
    <span className="relative block" style={{ width: size, height: rise + size * 0.5 }}>
      {what}
      {star && (
        <span className="fk-day-star">
          <Star size={size * 0.3} className={star === "new" ? "fk-path-star" : ""} />
        </span>
      )}
    </span>
  );
  const first = Math.max(0, at - 1);
  const here = gone ? at : first;
  const games: Stop[] = run.games.map((g, i) => ({
    key: `${g.kind}-${g.index}`,
    far: i > at,
    node: isle(
      <>
        <BareIsle className="absolute left-0 w-full" style={{ top: rise - (size * 46) / 308 }} />
        <span
          className="fk-run-pic absolute inset-x-0 text-center leading-none"
          style={{ bottom: size * 0.5 - 6, fontSize: size * 0.36, transform: i === here ? `translate(${size * 0.27}px, 4px) scale(0.86)` : undefined }}
          aria-hidden
        >
          {KIND_EMOJI[g.kind as keyof typeof KIND_EMOJI] ?? "☁️"}
        </span>
      </>,
      i === at - 1 ? "new" : i < at ? "old" : undefined,
    ),
  }));
  const day = (n: number, him: boolean) => isle(<DayIsle n={n} him={him} done={him} className="absolute inset-x-0 top-0 w-full" />);
  const stops: Stop[] = [
    ...games,
    { key: "today", far: !over, node: day(run.day, over) },
    ...(over && run.day + 1 < 28 ? [{ key: "tomorrow", far: true, node: day(run.day + 1, false) }] : []),
  ];
  const left = here < run.games.length ? -size * 0.16 : 0; // beside the game's picture

  return (
    <SkyPath
      className="fk-run"
      stops={stops.slice(first, first + many)}
      at={here - first}
      from={here > first ? 0 : undefined}
      step={step}
      rise={rise + 16}
      foot={size * 0.52}
      width={size * 2.9}
      swing={22}
      phase={-1.2}
      him={
        <span className="absolute" style={{ left: left - size * 0.36, bottom: -size * 0.07 }}>
          <Mascot
            act={him.act}
            face={him.face}
            size={size * 0.72}
            hat={hat}
            tint={tint}
            float={false}
            label=""
          />
        </span>
      }
    />
  );
}
