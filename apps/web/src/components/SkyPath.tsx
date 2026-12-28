"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Fluff } from "./CloudySoft";

// The way through the sky (B238, 28 Dec 2026): floating islands on winding stepping stones that climb. What is done
// lies below, Cloudy stands on the island of now, and what is still to come waits above him, pale in the clouds. The
// child's map, the path of today's games and the 28 days of the plan are all this one drawing. Movement: transform and
// opacity only (globals.css "The sky path"); calm screen, reduced motion and "Cloudy moves: Off" stop all of it.

export interface Stop {
  key: string;
  /** The island and what belongs to it. Its ground must lie `rise` px under its top. */
  node: ReactNode;
  /** Still to come: a cloud lies over its foot. */
  far?: boolean;
  /** A sign on the way up to this stop (a new week). */
  sign?: ReactNode;
  /** What drifts beside it, on the free side; every second stop has a cloud there if nothing is given. */
  side?: ReactNode;
}

/** Room for a sign between two stops, and the distance between two stepping stones (px). */
const SIGN = 84;
const STONE = 21;
const xOf = (i: number, swing: number, phase: number) => 50 + swing * Math.sin(i * 0.95 + phase);

export function SkyPath({
  stops,
  at,
  from,
  step,
  rise,
  foot,
  swing = 25,
  phase = 0.4,
  width,
  him,
  plain,
  still,
  scroll,
  className = "",
}: {
  /** The first stop is the lowest. */
  stops: Stop[];
  /** The stop that is now; `from`: where Cloudy was before, he hops from there. */
  at: number;
  from?: number;
  /** Height between two stops; the room above the ground of the highest stop and under the ground of the lowest (px). */
  step: number;
  rise: number;
  foot: number;
  /** How far the path swings to each side, in % of the width, and where in the swing it begins (radians). */
  swing?: number;
  phase?: number;
  /** The path's own width (px); without it the page's, up to 30 rem. */
  width?: number;
  /** Cloudy: drawn with his feet on the ground of the stop that is now. */
  him?: ReactNode;
  /** Vision mode: the path and its stops only. */
  plain?: boolean;
  /** "Cloudy moves: Off". */
  still?: boolean;
  /** Bring the stop that is now to the middle of the screen when the path opens. */
  scroll?: boolean;
  className?: string;
}) {
  const nowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroll) nowRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [scroll]);

  const climbed: number[] = [];
  stops.forEach((s, i) => climbed.push(i === 0 ? 0 : climbed[i - 1] + step + (s.sign ? SIGN : 0)));
  const height = rise + 16 + climbed[climbed.length - 1] + foot;
  const spot = stops.map((_, i) => ({ x: xOf(i, swing, phase), y: height - foot - climbed[i] }));
  /** The stepping stones from stop `i` up to the next one, on a soft S. */
  const stones = (i: number) => {
    const [a, b] = [spot[i], spot[i + 1]];
    const n = Math.round((a.y - b.y) / STONE);
    return Array.from({ length: n - 1 }, (_, k) => {
      const t = (k + 1) / n;
      return { x: a.x + (b.x - a.x) * (3 * t * t - 2 * t ** 3), y: a.y + (b.y - a.y) * (1.5 * t * (1 - t) + t ** 3) };
    });
  };
  const near = (i: number) => (Math.abs(i - at) < 4 ? "" : undefined);
  const start = from !== undefined && from !== at ? spot[from] : undefined;

  return (
    <div className={`fk-path ${className}`} style={{ height, width }} data-still={still ? "" : undefined}>
      <svg className="absolute inset-0 size-full" aria-hidden>
        {stops.slice(1).flatMap((s, i) =>
          i === at
            ? []
            : stones(i).map((p, k) => <circle key={`${s.key}-${k}`} cx={`${p.x}%`} cy={p.y} r={i < at ? 6.5 : 5.5} className={i < at ? "fk-stone-done" : "fk-stone"} />),
        )}
      </svg>
      {at < stops.length - 1 &&
        stones(at).map((p, k) => <i key={`n${k}`} className="fk-stone-next" style={{ left: `${p.x}%`, top: p.y, animationDelay: `${k * 0.2}s` }} aria-hidden />)}
      {!plain &&
        spot.map(({ x, y }, i) => {
          const side = stops[i].side ?? (i % 2 ? <Fluff kind={i % 4 === 1 ? "low" : "puff"} /> : null);
          return (
            side && (
              <span
                key={i}
                className="fk-path-cloud"
                data-near={near(i)}
                style={{ [x > 50 ? "left" : "right"]: `${(i * 7) % 9}%`, top: y - step * 0.35, width: stops[i].side ? undefined : i % 4 === 1 ? 74 : 58, animationDelay: `${-i * 1.7}s` } as CSSProperties}
                aria-hidden
              >
                {side}
              </span>
            )
          );
        })}
      {stops.map(
        (s, i) =>
          s.sign && (
            <div key={`s${s.key}`} className="fk-path-sign" style={{ top: i ? (spot[i].y + spot[i - 1].y) / 2 : height - 24 }}>
              {s.sign}
            </div>
          ),
      )}
      {stops.map((s, i) => (
        <div key={s.key} ref={i === at ? nowRef : undefined} className="fk-path-stop" data-stop={i === at ? "now" : i < at ? "past" : s.far ? "far" : "next"} style={{ left: `${spot[i].x}%`, top: spot[i].y - rise }}>
          <div className="fk-path-float" data-near={near(i)} style={{ animationDelay: `${-i * 1.3}s` }}>
            {s.node}
            {!plain && s.far && (
              <span className="fk-path-veil" style={{ top: rise }} aria-hidden>
                <Fluff />
              </span>
            )}
          </div>
        </div>
      ))}
      {him && !plain && (
        <div
          key={`${from}-${at}`}
          className="fk-path-him"
          data-hop={start ? "" : undefined}
          style={{ left: `${spot[at].x}%`, top: spot[at].y, "--dx": start ? `${start.x - spot[at].x}cqw` : "0px", "--dy": start ? `${start.y - spot[at].y}px` : "0px" } as CSSProperties}
        >
          <div className="fk-path-arc">{him}</div>
        </div>
      )}
    </div>
  );
}
