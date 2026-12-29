"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Fluff } from "@/components/CloudySoft";
import { ItemArt } from "@/components/ItemArt";
import { usePlay } from "@/features/play/context";
import type { SelectInfo } from "@/features/play/Target";
import { numId, numOf } from "@/lib/games/pools";
import { lineText, moreLessAnswer, payWith, type BazaarRound, type Dot, type MissingNumberRound, type NumberLineRound, type Part } from "@/lib/games/math";
import { ChoiceEngine, useSolved, type ChoiceSpec } from "./choice";
import { BALLOON, Balloon, Stall } from "./drawings";
import { ActionButton, answer, Frame, OptionCard, useActT, useClock, useHint, useLater } from "./kit";
import { Cards, LEAST, Under, useRoom } from "./room";
import { Series, type PlayerProps } from "./skillKit";
import { WordSign } from "./things";
import { NOTE_COLOURS, NOTE_INK, ringStyle } from "@/content/taskColors";

// Players of the new Math games (games spec 8 Nov 2026, §6.5).

/** 37500 → "37 500". */
export const groupDigits = (v: number) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// ---------------------------------------------------------------- more_less
export function MoreLessPlayer({ rounds, onDone }: PlayerProps<"more_less">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map(
      (r): ChoiceSpec => ({
        answer: moreLessAnswer(r),
        options: ["g0", "g1"],
        prompt: t(`act.skill.more.${r.ask}`),
        max: 330,
        label: (id) => t("skill.group", { n: Number(id.slice(1)) + 1 }),
        art: (id, size) => <Dots dots={r.groups[Number(id.slice(1))]} cover={r.cover} size={size} />,
      }),
    ),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** A plate of berries; with `cover`, a cloud slides over it after that many seconds (no countdown is shown). */
function Dots({ dots, cover, size }: { dots: Dot[]; cover: number; size: number }) {
  const later = useLater();
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (cover) later(() => setHidden(true), cover * 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const px = Math.round(size * 0.92);
  return (
    <span className="relative grid place-items-center" style={{ width: px, height: px }} aria-hidden>
      <svg viewBox="-9 -9 118 118" className="size-full">
        <g className="fk-land-art">
          <rect x="-7" y="-7" width="114" height="114" rx="31" fill="var(--pic-milk3)" />
          <rect x="-7" y="-8" width="114" height="112" rx="30" fill="var(--pic-milk1)" />
          <rect x="0" y="-1" width="100" height="98" rx="25" fill="var(--pic-milk2)" />
        </g>
        {dots.map((d, k) => {
          const r = [4.5, 6.5, 8.5][d.s];
          return (
            <g key={k} transform={`translate(${d.x * 100} ${d.y * 100 - 1})`}>
              <circle r={r} className="fk-berry" />
              <ellipse cx={r * -0.32} cy={r * -0.38} rx={r * 0.32} ry={r * 0.22} transform={`rotate(-32 ${r * -0.32} ${r * -0.38})`} fill="rgba(var(--shine), .62)" className="fk-land-art" />
            </g>
          );
        })}
      </svg>
      <span className={`fk-sky absolute inset-0 grid place-items-center transition-opacity duration-700 ${hidden ? "opacity-100" : "opacity-0"}`} style={{ borderRadius: px * 0.24 }}>
        <Fluff kind="puff" style={{ width: "76%" }} />
      </span>
    </span>
  );
}

// ---------------------------------------------------------------- number_line
export function NumberLinePlayer({ rounds, onDone }: PlayerProps<"number_line">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => {
      const text = lineText(r.target, r.frac);
      return {
        answer: `m${r.target}`,
        options: r.options.map((v) => `m${v}`),
        prompt: t("act.skill.line", { n: text }),
        label: (id) => t("skill.mark", { n: r.options.indexOf(Number(id.slice(1))) + 1 }),
        bare: true,
        ratio: BALLOON,
        art: (id, size, right) => <Balloon size={size}>{right && lineText(Number(id.slice(1)), r.frac)}</Balloon>,
        stage: <WordSign big>{text}</WordSign>,
        layout: (card) => <Line r={r} card={card} />,
        fit: [310, 240],
      };
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** The height of the ruler, and of the string of the lower balloons. */
const RULER = 62;
const STRING = 14;
/**
 * The number line as a ruler. A balloon is tied to each place that can be chosen, every other one a row higher, so they
 * are as big as the room allows. The right one shows its number once it is found.
 */
function Line({ r, card }: { r: NumberLineRound; card: (id: string, size: number) => ReactNode }) {
  const { w, h } = useRoom();
  const marks = Array.from({ length: r.max / r.tick + 1 }, (_, k) => k * r.tick);
  const edge = w < 480 ? 44 : 64; // half a balloon stands out at each end
  const long = Math.min(w, 940) - 2 * edge;
  const at = (v: number) => (v / r.max) * long;
  const near = Math.min(...r.options.slice(1).map((v, k) => at(v) - at(r.options[k])));
  const size = Math.floor(Math.max(LEAST, Math.min(124, 2 * near - 14, (h - RULER - STRING - 10) / (2 * BALLOON))));
  const high = Math.round(size * BALLOON);
  const up = (k: number) => RULER + STRING + (k % 2 ? high + 8 : 0);
  return (
    <div className="relative" style={{ width: long, height: up(1) + high, marginInline: edge }}>
      {r.options.map((v, k) => (
        <span key={v} className="absolute w-[3px] rounded-full bg-ink/55" style={{ left: at(v) - 1.5, bottom: RULER, height: up(k) - RULER + 8 }} />
      ))}
      <div className="fk-plate absolute bottom-0" style={{ height: RULER, insetInline: -30 }} aria-hidden>
        <span className="absolute inset-x-[26px] top-0 h-2 rounded-full bg-ink" />
        {marks.map((v) => (
          <span key={v} className="absolute top-1 w-1 -translate-x-1/2 rounded-full bg-ink" style={{ left: 30 + at(v), height: r.labels.includes(v) ? 21 : 14 }} />
        ))}
        {r.labels.map((v) => (
          <span key={v} className="absolute bottom-1.5 -translate-x-1/2 text-xl font-extrabold leading-none text-ink sm:text-2xl sm:leading-none" style={{ left: 30 + at(v) }}>
            {lineText(v, r.frac)}
          </span>
        ))}
      </div>
      {r.options.map((v, k) => (
        <span key={v} className="absolute" style={{ left: at(v) - size / 2, bottom: up(k) }}>
          {card(`m${v}`, size)}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- bazaar
const NOTE_LOOK: Record<number, string> = NOTE_COLOURS;
/** A so'm note as a simple coloured card with its number (the 500 coin is round); never a copy of a real note. */
function Note({ v, w }: { v: number; w: number }) {
  const t = useActT();
  const coin = v === 500;
  const h = Math.round(w * 0.5);
  const size = Math.min(w * 0.18, h * 0.36);
  return (
    <span
      className="fk-note fk-task-ring grid shrink-0 place-items-center font-extrabold leading-none"
      style={{ ...ringStyle(`note-${v in NOTE_LOOK ? v : "coin"}`), color: NOTE_INK, width: coin ? h : w, height: h, borderRadius: coin ? h / 2 : h * 0.16, backgroundColor: NOTE_LOOK[v] ?? NOTE_COLOURS.coin, fontSize: size }}
      aria-hidden
    >
      <span className="grid justify-items-center" style={{ gap: size * 0.16 }}>
        {groupDigits(v)}
        {!coin && <span style={{ fontSize: size * 0.56 }}>{t("skill.som", { n: "" }).trim()}</span>}
      </span>
    </span>
  );
}
/** The thing that is bought, on the stall with its price; beside it the money on the counter (what was given so far). */
function Shop({ r, money }: { r: BazaarRound; money?: number[] }) {
  const { w } = useRoom();
  const t = useActT();
  const som = (v: number) => t("skill.som", { n: groupDigits(v) }).replace(/ /g, "\u00a0"); // a sum never breaks in two
  const text = Math.round(Math.max(16, Math.min(26, w * 0.05)));
  return (
    <Stall
      cols={money ? 2 : 1}
      front={
        <>
          <span className="fk-tag" style={{ fontSize: text }}>
            {som(r.price)}
          </span>
          {r.mode === "pay" && (
            <span className="fk-plate px-3 py-1 text-center font-extrabold leading-tight text-ink" style={{ fontSize: Math.max(14, text * 0.78) }} aria-live="polite">
              {t("act.skill.bazaar.wallet", { n: som((money ?? []).reduce((s, v) => s + v, 0)) })}
            </span>
          )}
        </>
      }
    >
      {(place) => {
        const n = money?.length ?? 0;
        const note = Math.round(Math.min(place.w * (n > 1 ? 0.62 : 0.82), place.h * 1.5));
        const step = n > 1 ? Math.min(note * 0.6, (place.w * 0.94 - note) / (n - 1)) : 0;
        return (
          <>
            <ItemArt id={r.item} size={Math.round(Math.min(place.h, place.w * 0.8, 150))} />
            {money && (
              <span className="flex items-end pb-1.5">
                {n === 0 && <span className="fk-gap block" style={{ width: Math.round(place.w * 0.7), height: Math.round(Math.min(place.h * 0.7, place.w * 0.35)), borderRadius: 14 }} aria-hidden />}
                {money.map((v, k) => (
                  <span key={v} className="fk-pop block shrink-0" style={{ marginLeft: k ? step - note : 0 }}>
                    <Note v={v} w={note} />
                  </span>
                ))}
              </span>
            )}
          </>
        );
      }}
    </Stall>
  );
}

export function BazaarPlayer({ rounds, onDone }: PlayerProps<"bazaar">) {
  const t = useActT();
  const som = (v: number) => t("skill.som", { n: groupDigits(v) });
  const [specs] = useState(() =>
    rounds.map(
      (r): ChoiceSpec => ({
        answer: `v${r.mode === "change" ? r.paid! - r.price : r.price}`,
        options: r.options.map((v) => `v${v}`),
        prompt: r.mode === "change" ? t("act.skill.bazaar.change", { price: som(r.price), paid: som(r.paid!) }) : t("act.skill.bazaar.note", { price: som(r.price) }),
        max: 250,
        ratio: 0.56,
        label: (id) => som(Number(id.slice(1))),
        art: (id, size) =>
          r.mode === "change" ? (
            <span className="whitespace-nowrap font-extrabold leading-none text-ink" style={{ fontSize: Math.min(40, size * 0.17) }}>
              {groupDigits(Number(id.slice(1)))}
            </span>
          ) : (
            <Note v={Number(id.slice(1))} w={Math.round(size * 0.86)} />
          ),
        stage: <Shop r={r} money={r.paid ? [r.paid] : undefined} />,
        share: 0.48,
        least: 150,
      }),
    ),
  );
  if (rounds[0]?.mode === "pay") return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <PayRound key={i} r={r} index={i} total={rounds.length} next={next} last={last} />} />;
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** Pick notes from the wallet until they make the price; a note that does not belong in it is a gentle miss. */
function PayRound({ r, index, total, next, last }: { r: BazaarRound; index: number; total: number; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const som = (v: number) => t("skill.som", { n: groupDigits(v) });
  const right = payWith(r.options, r.price);
  const [got, setGot] = useState<number[]>([]);
  const [tried, setTried] = useState<number[]>([]);
  const left = right.filter((v) => !got.includes(v));
  const solved = !left.length;
  const choose = (v: number, info: SelectInfo) => {
    if (solved || got.includes(v)) return;
    const correct = right.includes(v);
    answer(ctx, { target: `v${left[0]}`, actual: `v${v}`, correct, latencyMs: clock.ms(), info, quiet: correct && left.length > 1 });
    if (!correct) {
      setTried((x) => [...x, v]);
      return hint.miss();
    }
    clock.reset();
    hint.reset();
    setGot((x) => [...x, v]);
  };
  const rows = Math.ceil(r.options.length / 3);
  return (
    <Frame
      prompt={t("act.skill.bazaar.pay", { price: som(r.price) })}
      speakKey={`pay${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[150 + rows * (LEAST + 12), 150]}
    >
      <Under picture={<Shop r={r} money={got} />} share={0.48}>
        <Cards ids={r.options} max={Math.round(210 * ctx.profile.targetScale)} ratio={0.56}>
          {(v, size) => (
            <OptionCard
              label={som(v)}
              size={size}
              height={Math.max(LEAST, Math.round(size * 0.56))}
              onSelect={(info) => choose(v, info)}
              pulse={!solved && hint.show && v === left[0]}
              faded={!solved && hint.fade && !left.includes(v)}
              state={got.includes(v) ? "solved" : tried.includes(v) ? "tried" : undefined}
            >
              <Note v={v} w={Math.round(size * 0.86)} />
            </OptionCard>
          )}
        </Cards>
      </Under>
    </Frame>
  );
}

// ---------------------------------------------------------------- missing_number
export function MissingNumberPlayer({ rounds, onDone }: PlayerProps<"missing_number">) {
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map(
      (r): ChoiceSpec => ({
        answer: numId(r.answer),
        options: r.options.map(numId),
        prompt: t("act.skill.missing"),
        max: 170,
        label: (id) => String(numOf(id)),
        stage: <Sum r={r} />,
      }),
    ),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** The sum on number blocks; small sums also show apples under each number. The found number drops into the gap. */
function Sum({ r }: { r: MissingNumberRound }) {
  const { w, h } = useRoom();
  const solved = useSolved();
  // Widths and heights in letters: a block is its digits and some air, a sign stands free.
  const block = (p: Part) => (typeof p === "number" ? Math.max(1.35, String(p).length * 0.62 + 0.5) : p === "?" ? 1.75 : 0.76);
  const apples = (p: Part) => (r.pics && typeof p === "number" ? p : 0);
  const long = r.parts.reduce<number>((s, p) => s + Math.max(block(p), Math.min(5, apples(p)) * 0.4) + 0.16, 0);
  const rows = Math.ceil(Math.max(0, ...r.parts.map(apples)) / 5);
  const em = Math.max(22, Math.min(84, (w - 32) / long, (h - 28) / (1.6 + (rows ? 0.2 + rows * 0.4 : 0))));
  return (
    <div className="fk-tray flex items-start justify-center px-4 py-3.5" style={{ gap: em * 0.16 }} role="img" aria-label={r.parts.join(" ")}>
      {r.parts.map((p, k) => (
        <span key={k} className="flex flex-col items-center" style={{ gap: em * 0.2 }}>
          <span
            className={`grid place-items-center font-extrabold leading-none ${p === "?" ? `fk-gap ${solved ? "fk-gap-ok text-ink" : "fk-gap-now"}` : `text-ink ${typeof p === "number" ? "fk-cell" : ""}`}`}
            style={{ fontSize: em, minWidth: em * block(p), height: em * 1.6 }}
          >
            {p === "?" && solved ? <span className="fk-pop">{r.answer}</span> : p}
          </span>
          {apples(p) > 0 && (
            <span className="grid" style={{ gridTemplateColumns: `repeat(${Math.min(5, apples(p))}, ${Math.round(em * 0.4)}px)` }} aria-hidden>
              {Array.from({ length: apples(p) }, (_, j) => (
                <ItemArt key={j} id="apple" size={Math.round(em * 0.38)} />
              ))}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
