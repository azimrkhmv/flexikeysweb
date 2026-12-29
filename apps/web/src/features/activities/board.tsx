"use client";

import { useState } from "react";
import { ItemArt, itemLabel } from "@/components/ItemArt";
import { VOCAB } from "@/content/vocab";
import { usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import type { PuzzleSkillRound } from "@/lib/games/existing";
import { ChoiceEngine, sceneSpec } from "./choice";
import { ActionButton, answer, CornerWords, Frame, shuffle, useActT, useClock, useHint, useLater } from "./kit";
import type { EngineProps } from "./registry";
import { Filled, Under } from "./room";
import { Baskets, type BasketFor } from "./skillKit";
import { Garden, StoryBook } from "./things";

// Archetype E (Board & Pieces) + word/story builders. Everything is tap-then-tap: no dragging.

// ---------------------------------------------------------------- sort (design game 15)
export function Sort({ activity, onDone }: EngineProps<"sort">) {
  const { uiLang } = usePlay();
  const [items] = useState(() => shuffle(activity.groups.flatMap((g) => g.items)));
  const baskets = activity.groups.map((g): BasketFor => ({ name: g.label[uiLang], icon: (size) => <span className="shrink-0 leading-none" style={{ fontSize: size * 0.86 }} aria-hidden>{g.icon}</span> }));
  return <SortBoard items={items} baskets={baskets} basketOf={(item) => activity.groups.findIndex((g) => g.items.includes(item))} onDone={onDone} />;
}

/**
 * Things to put into baskets. Only the next three wait above them, so a board of 16 still fits the screen: choose one
 * (the first is chosen already), then press its basket.
 */
export function SortBoard({ items, baskets, basketOf, onDone }: { items: string[]; baskets: BasketFor[]; basketOf: (item: string) => number; onDone: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const [placed, setPlaced] = useState<Record<string, number>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const left = items.filter((x) => !(x in placed));
  const tray = left.slice(0, 3);
  const current = tray.find((x) => x === picked) ?? tray[0];
  const gap = 12 + ctx.profile.spacing;

  const drop = (k: number, info: SelectInfo) => {
    if (!current) return;
    const right = basketOf(current);
    answer(ctx, { target: `group${right}`, actual: `group${k}`, correct: right === k, latencyMs: clock.ms(), info, quiet: left.length > 1 });
    if (right !== k) return hint.miss();
    clock.reset();
    hint.reset();
    setPlaced((p) => ({ ...p, [current]: k }));
    setPicked(null);
  };

  return (
    <Frame
      prompt={t("act.sort")}
      speakKey="sort"
      done={items.length - left.length}
      total={items.length}
      action={!current && <ActionButton label={t("act.done")} onSelect={onDone} pulse />}
      fit={[baskets.length > 2 ? 310 : 260, 220]}
    >
      <Under
        share={0.3}
        picture={
          <Filled>
            {({ w, h }) => {
              // Side by side above the baskets; on a low, wide screen one under the other beside them.
              const down = h > w;
              const size = Math.floor(Math.max(60, Math.min(130 * ctx.profile.targetScale, down ? w : h, ((down ? h : w) - 2 * gap) / 3)));
              return (
                <div className={`flex justify-center ${down ? "flex-col" : ""}`} style={{ gap, minHeight: size, minWidth: size }}>
                  {tray.map((id) => (
                    <Target
                      key={id}
                      label={itemLabel(id, ctx.learnLang, t)}
                      onSelect={() => setPicked(id)}
                      selected={id === current}
                      className={`fk-opt grid place-items-center transition ${id === current ? "fk-opt-ok -translate-y-1" : ""}`}
                      style={{ width: size, height: size }}
                    >
                      <ItemArt id={id} size={Math.round(size * 0.72)} />
                    </Target>
                  ))}
                </div>
              );
            }}
          </Filled>
        }
      >
        <Baskets
          baskets={baskets}
          inside={(k) => items.filter((x) => placed[x] === k)}
          onDrop={drop}
          right={current && hint.show ? basketOf(current) : undefined}
          only={current && hint.fade ? basketOf(current) : undefined}
        />
      </Under>
    </Frame>
  );
}

// ---------------------------------------------------------------- puzzle (archetype E)
export function Puzzle({ activity, onDone }: EngineProps<"puzzle">) {
  const [r] = useState((): PuzzleSkillRound => {
    const n = activity.grid * activity.grid;
    let tray = shuffle(Array.from({ length: n }, (_, k) => k));
    while (n > 1 && tray.every((v, k) => v === k)) tray = shuffle(tray);
    return { grid: activity.grid, picture: [VOCAB[activity.item]?.emoji ?? "🧩"], tray, rot: tray.map(() => 0), preview: true };
  });
  return <PuzzleBoard r={r} onDone={onDone} />;
}

/**
 * A picture cut into g×g pieces. Pick a piece (the next three wait in the tray), turn it with the Turn button if it
 * lies turned, then choose its place. A right place with the piece still turned is a gentle miss: the hint then
 * points at Turn.
 */
export function PuzzleBoard({ r, onDone }: { r: PuzzleSkillRound; onDone: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const hint = useHint();
  const g = r.grid;
  const n = g * g;
  const [rot, setRot] = useState(r.rot);
  const [placed, setPlaced] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const left = r.tray.filter((p) => !placed.includes(p));
  const tray = left.slice(0, 3);
  const current = picked !== null && tray.includes(picked) ? picked : tray[0];
  const turned = current !== undefined && rot[current] !== 0;
  const anyTurns = r.rot.some((x) => x !== 0);

  const drop = (slot: number, info: SelectInfo) => {
    if (current === undefined || placed.includes(slot)) return;
    const correct = current === slot && !turned;
    answer(ctx, { target: `slot${current}`, actual: `slot${slot}`, correct, latencyMs: clock.ms(), info, quiet: left.length > 1 });
    if (!correct) return hint.miss();
    clock.reset();
    hint.reset();
    setPlaced((p) => [...p, slot]);
    setPicked(null);
  };

  // Turn sits where the Done button comes at the end (the action corner), so the board keeps the room on a phone.
  const turn = anyTurns && current !== undefined && (
    <Target
      label={t("act.skill.turn")}
      onSelect={() => setRot((x) => x.map((v, k) => (k === current ? (v + 90) % 360 : v)))}
      pulse={hint.show && turned}
      className="fk-do2 flex items-center justify-center gap-2 px-7 text-xl"
    >
      <span className="text-3xl short:text-4xl short:leading-none" aria-hidden>↻</span>
      <CornerWords>{t("act.skill.turn")}</CornerWords>
    </Target>
  );
  return (
    <Frame prompt={t("act.puzzle")} speakKey="puzzle" done={placed.length} total={n} action={
      current === undefined ? (
        <ActionButton label={t("act.done")} onSelect={onDone} pulse />
      ) : (
        <>
          {/* B155 (Update 6): "Help me" shows the hint at once: the right place glows (or Turn, if the piece lies
              turned). Without it the hint came only after 2 wrong places. */}
          <Target label={t("act.skill.help")} onSelect={hint.ask} disabled={hint.show} className="fk-do2 flex flex-col items-center justify-center gap-0.5 px-4 text-sm disabled:opacity-50">
            <span className="text-2xl leading-none short:text-3xl short:leading-none low:text-4xl" aria-hidden>💡</span>
            <CornerWords>{t("act.skill.help")}</CornerWords>
          </Target>
          {turn}
        </>
      )
    } fit={[g * 63 + 96, g * 63 + 12]}>
      <Filled>
        {({ w, h }) => {
          // The pieces wait beside the board where the room is wide, else under it, all in one row.
          const wide = w > h * 1.12;
          const small = r.preview ? 4 : 3;
          // (On a low screen the help button lies over the corner below: the column of four starts at the top and ends above it.)
          const tile = wide ? Math.min(132, (h - 20 - (small - 1) * 14) / small, w * 0.24) : Math.min(84, (w - (small - 1) * 10) / small, h * 0.24);
          // A place on the board is at least 76 px, except on a 5×5 board on a phone: 60 px, the most that fits across.
          const piece = Math.max(60, Math.floor((Math.min(wide ? h : h - tile - 26, wide ? w - tile - 40 : w, 560) - 12 - (g - 1) * 3) / g));
          const bit = Math.max(60, Math.min(tile, piece + 8));
          return (
            <div className={`flex items-center justify-center ${wide ? "gap-7" : "flex-col gap-4"}`}>
              <div className="fk-show grid p-1.5" style={{ gridTemplateColumns: `repeat(${g}, ${piece}px)`, gap: 3, borderRadius: 22 }}>
                {Array.from({ length: n }, (_, slot) => {
                  const rest = hint.fade && (turned || slot !== current);
                  return placed.includes(slot) ? (
                    <PicturePiece key={slot} index={slot} g={g} picture={r.picture} size={piece} />
                  ) : (
                    <Target
                      key={slot}
                      label={t("act.slot", { n: slot + 1 })}
                      onSelect={(info) => drop(slot, info)}
                      pulse={hint.show && !turned && slot === current}
                      disabled={rest}
                      scanSkip={rest}
                      className={`fk-gap ${rest ? "opacity-25" : ""}`}
                      style={{ width: piece, height: piece, minWidth: 60, minHeight: 60 }}
                    >
                      <span className="sr-only">{slot + 1}</span>
                    </Target>
                  );
                })}
              </div>
              {/* The tray: the small whole picture, then the next three pieces. */}
              <div className={`flex items-center justify-center ${wide ? "flex-col gap-3.5" : "gap-2.5"} ${wide && r.preview ? "self-start" : ""}`}>
                {r.preview && (
                  <span className="shrink-0 overflow-hidden rounded-2xl shadow-soft" style={{ width: bit, height: bit }} aria-hidden>
                    <Picture picture={r.picture} size={bit} />
                  </span>
                )}
                {tray.map((p) => (
                  <Target
                    key={p}
                    label={t("act.piece", { n: p + 1 })}
                    onSelect={() => setPicked(p)}
                    selected={p === current}
                    className={`grid place-items-center overflow-hidden rounded-2xl border-4 bg-surface transition ${p === current ? "border-primary shadow-lift" : "border-surface shadow-soft"}`}
                    style={{ width: bit, height: bit, minWidth: 60, minHeight: 60 }}
                  >
                    <span className="block transition-transform duration-300" style={{ transform: `rotate(${rot[p]}deg)` }}>
                      <PicturePiece index={p} g={g} picture={r.picture} size={bit - 8} />
                    </span>
                  </Target>
                ))}
              </div>
            </div>
          );
        }}
      </Filled>
    </Frame>
  );
}

/**
 * The whole picture (px): one big thing, or five things, in a small country of its own. Between them, in every place a
 * 5×5 board would cut out, something else stands or flies, and the sky and the meadow change from one side to the other:
 * no two pieces look the same.
 */
function Picture({ picture, size }: { picture: string[]; size: number }) {
  const spots: [number, number, number][] = [[50, 52, picture.length > 1 ? 44 : 70], [18, 19, 21], [82, 19, 21], [18, 82, 21], [82, 82, 21]];
  return (
    <span className="relative block" style={{ width: size, height: size }}>
      <Garden />
      {picture.map((e, k) => (
        <span key={k} className="absolute -translate-x-1/2 -translate-y-1/2 leading-none" style={{ left: `${spots[k][0]}%`, top: `${spots[k][1]}%`, fontSize: (spots[k][2] / 100) * size }}>
          {e}
        </span>
      ))}
    </span>
  );
}

function PicturePiece({ index, g, picture, size }: { index: number; g: number; picture: string[]; size: number }) {
  return (
    <span className="relative block overflow-hidden rounded-lg" style={{ width: size, height: size }} aria-hidden>
      <span className="absolute" style={{ left: -(index % g) * size, top: -Math.floor(index / g) * size }}>
        <Picture picture={picture} size={g * size} />
      </span>
    </span>
  );
}

// ---------------------------------------------------------------- sentence builder
export function Sentence({ activity, onDone }: EngineProps<"sentence">) {
  const ctx = usePlay();
  const [sentences] = useState(() => activity.sentences[ctx.learnLang].slice(0, 3));
  const [i, setI] = useState(0);
  const last = i + 1 >= sentences.length;
  return <SentenceRound key={i} text={sentences[i]} index={i} total={sentences.length} last={last} next={() => (last ? onDone() : setI(i + 1))} />;
}

/** Words on cards; the sentence grows on a strip of paper, an empty place for each word still to come. */
function SentenceRound({ text, index, total, last, next }: { text: string; index: number; total: number; last: boolean; next: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const words = text.split(" ");
  const [cards] = useState(() => {
    let order = shuffle(words.map((w, k) => ({ w, k })));
    while (words.length > 1 && order.every((c, k) => c.k === k)) order = shuffle(order);
    return order;
  });
  const [used, setUsed] = useState<number[]>([]);
  const hint = useHint(() => ctx.say(text, ctx.learnLang));
  const later = useLater();
  const pos = used.length;
  const solved = pos >= words.length;

  const tap = (k: number, info: SelectInfo) => {
    if (solved) return;
    // Equal words (e.g. "the … the") are interchangeable.
    const correct = words[k] === words[pos];
    answer(ctx, { target: words[pos], actual: words[k], correct, latencyMs: clock.ms(), info, quiet: pos + 1 < words.length });
    if (!correct) return hint.miss();
    clock.reset();
    hint.reset();
    setUsed([...used, k]);
    if (pos + 1 === words.length) later(() => ctx.say(text, ctx.learnLang), 700);
  };

  return (
    <Frame
      prompt={t("act.sentence")}
      speak={[[t("act.sentence"), "ui"], [text, "learn"]]}
      speakKey={`r${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[300, 170]}
    >
      <Filled>
        {({ w, h }) => {
          const letter = Math.round(Math.max(20, Math.min(40, w / 12, h / 6)));
          return (
            <>
              <div className="fk-paper flex flex-wrap items-center justify-center font-extrabold text-ink" style={{ width: Math.min(w, 780), minHeight: letter * 3.4, padding: `${letter * 0.8}px ${letter * 0.6}px ${letter * 0.55}px`, gap: letter * 0.4, fontSize: letter, lineHeight: 1.3 }}>
                {words.map((word, k) =>
                  k < pos ? (
                    <span key={k} className="fk-pop px-[0.2em]">
                      {word}
                    </span>
                  ) : (
                    <span key={k} className={`fk-gap ${k === pos ? "fk-gap-now" : ""}`} style={{ width: letter * 3, height: letter * 1.7 }} aria-hidden />
                  ),
                )}
              </div>
              <div className="flex flex-wrap justify-center" style={{ gap: 8 + ctx.profile.spacing, maxWidth: Math.min(w, 860) }}>
                {cards
                  .filter(({ k }) => !used.includes(k))
                  .map(({ w: word, k }) => {
                    const rest = hint.fade && word !== words[pos];
                    return (
                      <Target
                        key={k}
                        label={word}
                        onSelect={(info) => tap(k, info)}
                        pulse={!solved && hint.show && word === words[pos]}
                        disabled={rest}
                        scanSkip={rest}
                        className={`fk-opt font-extrabold text-ink ${rest ? "opacity-25" : ""}`}
                        style={{ fontSize: letter, lineHeight: 1.2, paddingInline: letter * 0.75, minHeight: Math.max(64, letter * 2.2) }}
                      >
                        {word}
                      </Target>
                    );
                  })}
              </div>
            </>
          );
        }}
      </Filled>
    </Frame>
  );
}

// ---------------------------------------------------------------- story read-along
export function Story({ activity, onDone }: EngineProps<"story">) {
  const ctx = usePlay();
  const t = useActT();
  const [page, setPage] = useState(0);
  const pages = activity.pages;
  const total = pages.length + (activity.question ? 1 : 0);
  const [question] = useState(() => activity.question && sceneSpec(activity.question, ctx.uiLang, ctx.profile.optionCount));

  if (page >= pages.length && question) return <ChoiceEngine rounds={[question]} onDone={onDone} offset={pages.length} total={total} />;
  const p = pages[Math.min(page, pages.length - 1)];
  const lastPage = page + 1 >= pages.length;
  return (
    <Frame
      prompt={t("act.story")}
      speak={[[p.text[ctx.learnLang], "learn"]]}
      speakKey={`p${page}`}
      done={page}
      total={total}
      action={<ActionButton label={t(lastPage && !question ? "act.done" : "act.next")} onSelect={() => (lastPage && !question ? onDone() : setPage(page + 1))} />}
      fit={[300, 170]}
    >
      <StoryBook scene={p.scene} text={p.text[ctx.learnLang]} page={page} />
    </Frame>
  );
}
