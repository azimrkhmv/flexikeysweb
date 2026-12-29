"use client";

import { motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { ItemArt, itemLabel } from "@/components/ItemArt";
import { ringStyle, WHICH_WAY_BLUE } from "@/content/taskColors";
import { usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { dirOf, dirRot, FISH_MS, fishGrid, type OddOneOutRound, type TrackFishRound, type WhichWayRound } from "@/lib/games/attention";
import { glyph, glyphId } from "@/lib/games/glyph";
import { ChoiceEngine, type ChoiceSpec } from "./choice";
import { SeaBed, SoftFish } from "./drawings";
import { ActionButton, answer, Frame, useActT, useClock, useHint, useLater } from "./kit";
import { Filled, LEAST, useRoom, type Box } from "./room";
import { Series, type PlayerProps } from "./skillKit";

// Players of the new Attention games (games spec 8 Nov 2026, §6.1).

// ---------------------------------------------------------------- odd_one_out
/** Up to 16 pictures: one board of options. More (Summit has 36) do not fit a phone at a size a child can press, so
 *  the child first picks the row with the different one, then the picture in that row. */
export function OddOneOutPlayer({ rounds, onDone }: PlayerProps<"odd_one_out">) {
  const t = useActT();
  if (rounds[0].options.length <= 16) {
    const specs = rounds.map((r): ChoiceSpec => ({
      answer: r.odd,
      options: r.options,
      prompt: t("act.skill.odd"),
    }));
    return <ChoiceEngine rounds={specs} onDone={onDone} />;
  }
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <OddRows key={i} r={r} index={i} total={rounds.length} next={next} last={last} />} />;
}

/**
 * How the rows of a big board stand in its room: under each other, or in two columns where a low, wide room has bigger
 * pictures that way. `high`: a row's height; `pic`: a picture.
 */
export function rowsIn(rows: number, perRow: number, { w, h }: Box) {
  const [one, two] = [1, 2].map((cols) => {
    const lines = Math.ceil(rows / cols);
    const wide = Math.floor((Math.min(w, cols * 760) - (cols - 1) * 12) / cols);
    const high = Math.floor(Math.max(LEAST, Math.min(104, (h - (lines - 1) * 8) / lines)));
    return { cols, wide, high, pic: Math.floor(Math.max(28, Math.min(high - 12, (wide - 28) / perRow - 6))), fits: lines * (high + 8) - 8 <= h };
  });
  return two.pic > 36 && (!one.fits || two.pic > one.pic) ? two : one;
}

function OddRows({ r, index, total, next }: { r: OddOneOutRound; index: number; total: number; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const [row, setRow] = useState<number | null>(null);
  const perRow = Math.ceil(Math.sqrt(r.options.length));
  const rows = Array.from({ length: Math.ceil(r.options.length / perRow) }, (_, k) => r.options.slice(k * perRow, (k + 1) * perRow));
  const oddRow = Math.floor(r.options.indexOf(r.odd) / perRow);

  if (row !== null)
    return (
      <ChoiceEngine
        rounds={[
          {
            answer: r.odd,
            options: rows[row],
            prompt: t("act.skill.odd"),
          },
        ]}
        offset={index}
        total={total}
        onDone={next}
      />
    );

  const pickRow = (k: number, info: SelectInfo) => {
    if (k === oddRow) return setRow(k); // the right row: on to the pictures (the try is the picture itself)
    answer(ctx, {
      target: `row${oddRow}`,
      actual: `row${k}`,
      correct: false,
      latencyMs: clock.ms(),
      info,
    });
    hint.miss();
  };
  return (
    <Frame prompt={t("act.skill.odd.row")} speakKey={`rows${index}`} done={index} total={total} fit={[rows.length * (LEAST + 8) - 8, Math.ceil(rows.length / 2) * (LEAST + 8) - 8]}>
      <Filled>
        {(room) => {
          const { cols, wide, high, pic } = rowsIn(rows.length, perRow, room);
          return (
            <div className="grid gap-x-3 gap-y-2" style={{ gridTemplateColumns: `repeat(${cols}, ${wide}px)` }}>
              {rows.map((items, k) => {
                const rest = hint.fade && k !== oddRow;
                return (
                  <Target
                    key={k}
                    label={t("act.skill.row", { n: k + 1 })}
                    onSelect={(info) => pickRow(k, info)}
                    pulse={hint.show && k === oddRow}
                    disabled={rest}
                    scanSkip={rest}
                    className={`fk-opt flex items-center justify-around px-2 ${rest ? "opacity-25" : ""}`}
                    style={{ width: wide, height: high }}
                  >
                    {items.map((id) => (
                      <ItemArt key={id} id={id} size={pic} />
                    ))}
                  </Target>
                );
              })}
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}

// ---------------------------------------------------------------- track_fish
export function TrackFishPlayer({ rounds, onDone }: PlayerProps<"track_fish">) {
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <FishRound key={i} r={r} index={i} total={rounds.length} next={next} last={last} />} />;
}

/**
 * Some fish glow, then all swim and mix, then stop: only then can the child choose (so switch scanning works). After
 * 2 mistakes the right fish that are left glow again for a moment; after 4 the other fish fade.
 */
function FishRound({ r, index, total, next, last }: { r: TrackFishRound; index: number; total: number; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const later = useLater();
  const reduce = useReducedMotionConfig();
  const [cols, rows] = fishGrid(r.paths.length);
  const moves = r.paths[0].length - 1;
  const ms = FISH_MS[r.speed];
  const [stage, setStage] = useState(0); // 0 glowing at the start, 1…moves swimming, then picking
  const [found, setFound] = useState<number[]>([]);
  const [glowAgain, setGlowAgain] = useState(false);
  const picking = stage > moves;
  const left = r.glow.filter((f) => !found.includes(f));
  const solved = picking && !left.length;

  useEffect(() => {
    if (picking) return;
    const id = setTimeout(() => setStage((s) => s + 1), stage === 0 ? 2200 : ms);
    return () => clearTimeout(id);
  }, [stage, picking, ms]);
  useEffect(() => {
    if (picking) clock.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picking]);

  const tap = (f: number, info: SelectInfo) => {
    if (!picking || solved || found.includes(f)) return;
    const correct = r.glow.includes(f);
    answer(ctx, {
      target: `fish${left[0]}`,
      actual: `fish${f}`,
      correct,
      latencyMs: clock.ms(),
      info,
      quiet: correct && left.length > 1,
    });
    if (!correct) {
      hint.miss();
      if (hint.misses + 1 === 2) {
        setGlowAgain(true);
        later(() => setGlowAgain(false), 1500);
      }
      return;
    }
    clock.reset();
    hint.reset(); // the next fish starts without the hints of this one
    setFound((x) => [...x, f]);
  };

  return (
    <Frame
      still={!picking}
      prompt={t(picking ? "act.skill.fish.pick" : "act.skill.fish.watch")}
      speakKey={`fish${index}${picking ? "p" : "w"}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[rows * 80, rows * 66]}
    >
      <Filled>{sea}</Filled>
    </Frame>
  );

  /** The sea, as big as the room; the fish have their places in it in parts of a hundred. */
  function sea(room: Box) {
    const w = Math.round(Math.min(room.w, room.h * 1.9));
    const h = Math.round(Math.min(room.h, w * 1.25));
    const size = Math.round(Math.max(LEAST, Math.min(112, (w * 0.78) / cols, (h * 0.78) / rows)));
    return (
      <div className="fk-sea relative overflow-hidden rounded-fk-lg" style={{ width: w, height: h }}>
        <SeaBed w={w} h={h} />
        {r.paths.map((path, f) => {
          const at = Math.min(stage, moves);
          const [x, y] = path[at];
          const facingRight = at > 0 && path[at][0] > path[at - 1][0];
          const glowing = (stage === 0 && r.glow.includes(f)) || (glowAgain && left.includes(f)) || found.includes(f);
          const rest = picking && hint.fade && !r.glow.includes(f);
          return (
            <motion.div
              key={f}
              className="absolute"
              initial={false}
              animate={{ left: `${x}%`, top: `${y}%` }}
              transition={{
                // B156: stage 1 is the first swim, so it glides too (it was `stage <= 1`: every fish jumped at once).
                duration: reduce || stage === 0 ? 0 : ms / 1000,
                ease: "easeInOut",
              }}
            >
              <Target
                label={t("act.skill.fish", { n: f + 1 })}
                onSelect={(info) => tap(f, info)}
                disabled={!picking || solved || rest}
                scanSkip={!picking || rest || found.includes(f)}
                selected={found.includes(f)}
                pulse={picking && hint.show && f === left[0] && !glowAgain}
                className={`grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition-[background,box-shadow,opacity] duration-300 disabled:opacity-100 ${rest ? "opacity-25 disabled:opacity-25" : ""}`}
                style={{
                  width: size,
                  height: size,
                  minWidth: LEAST,
                  minHeight: LEAST,
                  background: glowing ? "radial-gradient(circle, var(--pic-gold1) 40%, var(--pic-gold2))" : "transparent",
                  boxShadow: glowing ? "0 0 22px 8px color-mix(in srgb, var(--sunGlow) 60%, transparent)" : undefined,
                }}
              >
                <span
                  className="block"
                  style={{ width: Math.round(size * 0.88), transform: facingRight ? "scaleX(-1)" : undefined }}
                  aria-hidden
                >
                  <SoftFish />
                </span>
              </Target>
            </motion.div>
          );
        })}
      </div>
    );
  }
}

// ---------------------------------------------------------------- which_way
export function WhichWayPlayer({ rounds, onDone }: PlayerProps<"which_way">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({
      answer: r.answer,
      options: r.options,
      prompt: t(r.blue ? "act.skill.way.blue" : "act.skill.way"),
      label: (id) => t(`skill.dir.${dirOf(id)}`),
      stage: <Arrows r={r} />,
    })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** The arrows in a row: the middle one bigger, green, or blue when the answer is the other way; the others pink. */
function Arrows({ r }: { r: WhichWayRound }) {
  const t = useActT();
  const { w, h } = useRoom();
  const n = r.flank * 2 + 1;
  const size = Math.floor(Math.min(n === 1 ? 170 : 120, (w - 40) / n - 8, h - 40));
  const arrow = (k: number) => {
    const middle = k === r.flank;
    const d = middle ? r.dir : r.flankDir!;
    return (
      <ItemArt
        key={k}
        id={glyphId(
          glyph({
            shape: "arrow",
            color: middle ? (r.blue ? "blue" : "green") : "pink",
            rot: dirRot(d),
            size: middle ? 2 : 1,
          }),
        )}
        size={size}
      />
    );
  };
  return (
    <div className="fk-tray flex items-center justify-center gap-2 p-4" role="img" aria-label={itemLabel(r.answer, "en", t)}>
      {Array.from({ length: n }, (_, k) => (
        <span key={k} className={k === r.flank ? `rounded-xl ${r.blue ? "fk-task-ring" : ""}` : ""} style={k === r.flank && r.blue ? { ...ringStyle("arrow-blue"), boxShadow: `0 0 0 4px ${WHICH_WAY_BLUE}` } : undefined}>
          {arrow(k)}
        </span>
      ))}
    </div>
  );
}
