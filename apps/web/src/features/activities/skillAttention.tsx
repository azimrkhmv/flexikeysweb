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
import { ActionButton, answer, denseSize, fitSize, Frame, useActT, useClock, useHint, useLater } from "./kit";
import { Series, useBox, type PlayerProps } from "./skillKit";

// Players of the new Attention games (games spec 8 Nov 2026, §6.1).

// ---------------------------------------------------------------- odd_one_out
/** Up to 16 pictures: one board of options. More (Summit has 36) do not fit a phone at a size a child can press, so
 *  the child first picks the row with the different one, then the picture in that row. */
export function OddOneOutPlayer({ rounds, onDone }: PlayerProps<"odd_one_out">) {
  const ctx = usePlay();
  const t = useActT();
  if (rounds[0].options.length <= 16) {
    const specs = rounds.map((r): ChoiceSpec => ({
      answer: r.odd,
      options: r.options,
      prompt: t("act.skill.odd"),
      size: denseSize(ctx, r.options.length),
    }));
    return <ChoiceEngine rounds={specs} onDone={onDone} />;
  }
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <OddRows key={i} r={r} index={i} total={rounds.length} next={next} last={last} />} />;
}

function OddRows({ r, index, total, next }: { r: OddOneOutRound; index: number; total: number; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const { attach, w: boxW, h: boxH } = useBox();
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
            size: fitSize(110, 3),
          },
        ]}
        offset={index}
        total={total}
        onDone={next}
      />
    );

  // A row is at least 60 px high; its pictures fill it across.
  const rowH = Math.max(60, Math.min(84, Math.floor((boxH - (rows.length - 1) * 8) / rows.length) || 60));
  const pic = Math.max(28, Math.min(rowH - 14, Math.floor(((boxW || 600) - 24) / perRow) - 6));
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
    <Frame prompt={t("act.skill.odd.row")} speakKey={`rows${index}`} done={index} total={total}>
      <div ref={attach} className="relative min-h-0 w-full max-w-3xl flex-1">
        <div className="absolute inset-0 flex flex-col justify-center gap-2">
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
                className={`flex w-full items-center justify-around rounded-2xl bg-surface px-2 shadow-soft hover:bg-sun-soft ${rest ? "opacity-25" : ""}`}
                style={{ height: rowH, minHeight: 60 }}
              >
                {items.map((id) => (
                  <ItemArt key={id} id={id} size={pic} />
                ))}
              </Target>
            );
          })}
        </div>
      </div>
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
    >
      <div
        className="fk-sea relative aspect-square w-[min(100%,46dvh)] overflow-hidden rounded-fk-lg [container-type:size] sm:aspect-[4/3] sm:w-[min(100%,38rem,calc(50dvh*4/3))]"
      >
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
                  width: `min(84px, ${78 / cols}cqw, ${78 / rows}cqh)`,
                  height: `min(84px, ${78 / cols}cqw, ${78 / rows}cqh)`,
                  minWidth: 60,
                  minHeight: 60,
                  background: glowing ? "radial-gradient(circle, var(--pic-gold1) 40%, var(--pic-gold2))" : "transparent",
                  boxShadow: glowing ? "0 0 22px 8px color-mix(in srgb, var(--sunGlow) 60%, transparent)" : undefined,
                }}
              >
                <span
                  className="block"
                  style={{ width: `max(52px, min(78px, ${70 / cols}cqw, ${74 / rows}cqh))`, transform: facingRight ? "scaleX(-1)" : undefined }}
                  aria-hidden
                >
                  <SoftFish />
                </span>
              </Target>
            </motion.div>
          );
        })}
      </div>
    </Frame>
  );
}

/** A round orange fish that swims to the left (all fish look the same: only the child's eyes can follow them). */
function SoftFish() {
  return (
    <svg viewBox="0 0 100 66" width="100%" style={{ display: "block", overflow: "visible" }}>
      <g stroke="var(--pic-roof3)" strokeWidth="3" strokeLinejoin="round">
        <path d="M70 33C82 14 92 10 97 14C93 26 93 40 97 52C92 56 82 52 70 33Z" fill="var(--pic-roof2)" />
        <path d="M36 12C44 0 60 0 64 12L58 20H40Z" fill="var(--pic-roof2)" />
        <path d="M4 34C10 12 34 6 52 10C68 14 78 26 80 34C76 44 66 54 52 57C32 61 10 54 4 34Z" fill="var(--pic-gold2)" />
      </g>
      <path d="M12 28C20 16 36 12 50 15" fill="none" stroke="var(--pic-gold1)" strokeWidth="6" strokeLinecap="round" />
      <path d="M48 36C56 34 62 38 63 44C56 48 50 45 48 36Z" fill="var(--pic-roof2)" />
      <circle cx="22" cy="31" r="6" fill="var(--cloudyFace)" />
      <circle cx="20" cy="29" r="2.2" fill="rgb(var(--shine))" />
      <path d="M12 42Q18 47 24 43" fill="none" stroke="var(--cloudyFace)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- which_way
export function WhichWayPlayer({ rounds, onDone }: PlayerProps<"which_way">) {
  const ctx = usePlay();
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => ({
      answer: r.answer,
      options: r.options,
      prompt: t(r.blue ? "act.skill.way.blue" : "act.skill.way"),
      size: denseSize(ctx, r.options.length, 120),
      label: (id) => t(`skill.dir.${dirOf(id)}`),
      stage: <Arrows r={r} />,
    })),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** The arrows in a row: the middle one bigger, green, or blue when the answer is the other way; the others pink. */
function Arrows({ r }: { r: WhichWayRound }) {
  const t = useActT();
  const n = r.flank * 2 + 1;
  const size = `min(72px, calc((100vw - 120px) / ${n}))`;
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
    <div className="flex items-center justify-center gap-1 rounded-fk-lg bg-surface-2 px-3 py-4 shadow-inner" role="img" aria-label={itemLabel(r.answer, "en", t)}>
      {Array.from({ length: n }, (_, k) => (
        <span key={k} className={k === r.flank ? `rounded-xl ${r.blue ? "fk-task-ring" : ""}` : ""} style={k === r.flank && r.blue ? { ...ringStyle("arrow-blue"), boxShadow: `0 0 0 4px ${WHICH_WAY_BLUE}` } : undefined}>
          {arrow(k)}
        </span>
      ))}
    </div>
  );
}
