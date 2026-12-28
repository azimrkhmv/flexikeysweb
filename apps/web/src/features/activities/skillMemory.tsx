"use client";

import { motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { ItemArt, itemLabel } from "@/components/ItemArt";
import { usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { nBackQuestions, type CardPairsRound, type NBackRound, type ShoppingRound } from "@/lib/games/memory";
import { baseId, lookOf, wordOf } from "@/lib/games/pools";
import { Flip } from "./anim";
import { ChoiceEngine, useSolved, type ChoiceSpec } from "./choice";
import { CardBack, CardFace, SeaBed, SoftFish } from "./drawings";
import { ActionButton, answer, Frame, HowTo, OptionCard, useActT, useClock, useHint, useHowTo, useLater } from "./kit";
import { Cards, Filled, LEAST, Room, Under, useRoom } from "./room";
import { Series, YesNo, type PlayerProps } from "./skillKit";
import { Basket, BASKET, Gap, InBasket, Shelf, Standing } from "./things";

// Players of the new Memory games (games spec 8 Nov 2026, §6.2).

// ---------------------------------------------------------------- card_pairs
export function CardPairsPlayer({ rounds, onDone }: PlayerProps<"card_pairs">) {
  const how = useHowTo("card_pairs");
  if (!how.ready) return null;
  if (how.show) return <PairsHowTo onPlay={how.done} />;
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <PairsBoard key={i} r={r} next={next} last={last} />} />;
}

/** B157: the example before Card Pairs: two different cards close again, two the same stay open, all pairs found. */
function PairsHowTo({ onPlay }: { onPlay: () => void }) {
  const t = useActT();
  const faces = ["apple", "dog", "dog", "apple"];
  const board = (up: number[], matched: number[]) => (
    <Filled>
      {({ w, h }) => {
        const size = Math.floor(Math.max(LEAST, Math.min(140, h, (w - 36) / 4)));
        return (
          <div className="flex gap-3" aria-hidden>
            {faces.map((id, k) => (
              <Flip key={k} up={up.includes(k) || matched.includes(k)} size={size} front={<CardFace size={size} id={id} found={matched.includes(k)} />} back={<CardBack size={size} />} />
            ))}
          </div>
        );
      }}
    </Filled>
  );
  return (
    <HowTo
      onPlay={onPlay}
      steps={[
        { say: t("act.howto.pairs.1"), view: board([], []) },
        { say: t("act.howto.pairs.2"), view: board([0, 2], []) },
        { say: t("act.howto.pairs.3"), view: board([], [0, 3]) },
        { say: t("act.howto.pairs.4"), view: board([], [0, 1, 2, 3]) },
      ]}
    />
  );
}

/** Flips without a pair before one pair pulses for a moment (spec §6.2). */
const PAIR_HINT_AFTER = 4;

/**
 * Turn two cards: a pair stays up, two different ones turn back after a moment. A mismatch is a mistake only when
 * the child had already seen where the partner was; turning new cards is just looking. After 4 flips with no pair,
 * one pair pulses for a moment.
 */
function PairsBoard({ r, next, last }: { r: CardPairsRound; next: () => void; last: boolean }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const later = useLater();
  const n = r.cards.length;
  const [up, setUp] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [seen, setSeen] = useState<number[]>([]);
  const [flips, setFlips] = useState(0);
  const [pulse, setPulse] = useState<number[]>([]);
  const solved = matched.length === n;
  const partner = (k: number) => r.cards.findIndex((c, j) => j !== k && lookOf(c) === lookOf(r.cards[k]));

  const tap = (k: number, info: SelectInfo) => {
    if (solved || up.length >= 2 || up.includes(k) || matched.includes(k)) return;
    setSeen((s) => (s.includes(k) ? s : [...s, k]));
    if (!up.length) return setUp([k]);
    const a = up[0];
    setUp([a, k]);
    if (partner(a) === k) {
      answer(ctx, {
        target: baseId(r.cards[a]),
        actual: baseId(r.cards[k]),
        correct: true,
        latencyMs: clock.ms(),
        info,
        quiet: matched.length + 2 < n,
      });
      clock.reset();
      setFlips(0);
      setPulse([]);
      later(() => {
        setMatched((m) => [...m, a, k]);
        setUp([]);
      }, 450);
      return;
    }
    // The partner of the first card was seen before: a real mistake. Otherwise the child was still finding out.
    if (seen.includes(partner(a)))
      answer(ctx, {
        target: baseId(r.cards[a]),
        actual: baseId(r.cards[k]),
        correct: false,
        latencyMs: clock.ms(),
        info,
      });
    const f = flips + 2;
    if (f >= PAIR_HINT_AFTER) {
      const k0 = r.cards.findIndex((_, j) => !matched.includes(j));
      setPulse([k0, partner(k0)]);
      ctx.emit({
        type: "hint_shown",
        levelId: ctx.levelId,
        activityId: ctx.activityId,
      });
      later(() => setPulse([]), 2000);
      setFlips(0);
    } else setFlips(f);
    later(() => setUp([]), 900);
  };

  return (
    <Frame
      prompt={t("act.skill.pairs")}
      speakKey="pairs"
      done={matched.length / 2}
      total={n / 2}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[Math.ceil(n / 4) * (LEAST + 10), Math.ceil(n / 7) * (LEAST + 10)]}
    >
      <Cards ids={r.cards} max={Math.round(150 * ctx.profile.targetScale)} gap={10}>
        {(id, size, k) => {
          const found = matched.includes(k);
          const faceUp = up.includes(k) || found;
          return (
            <Target
              label={faceUp ? itemLabel(baseId(id), ctx.learnLang, t) : t("act.skill.card", { n: k + 1 })}
              onSelect={(info) => tap(k, info)}
              disabled={solved || found}
              scanSkip={found}
              selected={found}
              pulse={pulse.includes(k)}
              className="disabled:opacity-100"
              style={{ width: size, height: size, minWidth: LEAST, minHeight: LEAST, borderRadius: size * 0.2 }}
            >
              <Flip up={faceUp} size={size} front={<CardFace size={size} id={id} found={found} />} back={<CardBack size={size} />} />
            </Target>
          );
        }}
      </Cards>
    </Frame>
  );
}

// ---------------------------------------------------------------- shopping_list
export function ShoppingListPlayer({ rounds, onDone }: PlayerProps<"shopping_list">) {
  return <Series rounds={rounds} onDone={onDone} render={(r, i, next, last) => <ShopRound key={i} r={r} index={i} total={rounds.length} next={next} last={last} />} />;
}

/**
 * The list is said (and at the easy steps shown), then, at the hard steps, some fish swim for a while; then the child
 * picks the things from the shelf and presses Done. A thing not on the list is a gentle miss. No countdown is shown.
 */
function ShopRound({ r, index, total, next, last }: { r: ShoppingRound; index: number; total: number; next: () => void; last: boolean }) {
  const { show, replay, wait } = r;
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const later = useLater();
  const [phase, setPhase] = useState<"listen" | "wait" | "pick">("listen");
  const [got, setGot] = useState<string[]>([]);
  const [tried, setTried] = useState<string[]>([]);
  const [replayed, setReplayed] = useState(false);
  const hint = useHint();
  const words = r.list.map((id) => wordOf(id, ctx.learnLang) ?? itemLabel(id, ctx.learnLang, t)).join(", ");
  const left = r.list.filter((x) => !got.includes(x));
  const solved = phase === "pick" && !left.length;

  useEffect(() => {
    if (phase === "pick") clock.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const ready = () => {
    if (!wait) return setPhase("pick");
    setPhase("wait");
    later(() => setPhase("pick"), wait * 1000);
  };
  const choose = (id: string, info: SelectInfo) => {
    if (solved || got.includes(id)) return;
    const correct = r.list.includes(id);
    answer(ctx, {
      target: left[0],
      actual: id,
      correct,
      latencyMs: clock.ms(),
      info,
      quiet: correct && left.length > 1,
    });
    if (!correct) {
      setTried((x) => [...x, id]);
      return hint.miss();
    }
    clock.reset();
    hint.reset();
    setGot((x) => [...x, id]);
  };

  if (phase === "listen")
    return (
      <Frame
        prompt={t("act.skill.shop.listen")}
        speak={[
          [t("act.skill.shop.listen"), "ui"],
          [words, "learn"],
        ]}
        speakKey={`list${index}`}
        done={index}
        total={total}
        action={<ActionButton label={t("act.ready")} onSelect={ready} />}
        fit={[240, 170]}
      >
        <Filled>
          {({ w, h }) => {
            const wide = Math.min(w, 620);
            const high = Math.min(h, 380);
            // The list on a sheet of paper; when it is only heard, the empty basket waits for its things.
            if (!show) return <Basket size={Math.round(Math.min(wide, high / BASKET, 360))} />;
            return (
              <div className="fk-paper px-6 pt-8 pb-6">
                <Room value={{ w: wide - 48, h: high - 56 }}>
                  <Cards ids={r.list} max={130} gap={10}>
                    {(id, size) => <ItemArt id={id} size={size} />}
                  </Cards>
                </Room>
              </div>
            );
          }}
        </Filled>
      </Frame>
    );
  if (phase === "wait")
    return (
      <Frame prompt={t("act.skill.shop.wait")} speakKey={`wait${index}`} done={index} total={total} fit={[240, 170]}>
        <SwimmingFish />
      </Frame>
    );
  return (
    <Frame
      prompt={t("act.skill.shop.pick")}
      speakKey={`pick${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={
        solved ? (
          <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />
        ) : (
          replay && (
            <Target
              label={t("act.skill.shop.again")}
              onSelect={() => {
                setReplayed(true);
                ctx.say(words, ctx.learnLang);
              }}
              disabled={replayed}
              className="fk-do2 flex items-center justify-center gap-2 px-6 text-lg disabled:opacity-40"
            >
              <RotateCcw className="size-6 shrink-0" aria-hidden />
              {t("act.skill.shop.again")}
            </Target>
          )
        )
      }
      fit={[130 + Math.ceil(r.shelf.length / 4) * (LEAST + 28), Math.ceil(r.shelf.length / 6) * (LEAST + 28) + 24]}
    >
      <Under picture={<Shopping list={r.list} got={got} />} share={0.36}>
        <Shelf n={r.shelf.length} max={Math.round(140 * ctx.profile.targetScale)} gap={10}>
          {(k, size) => {
            const id = r.shelf[k];
            return got.includes(id) ? (
              <span style={{ width: size, height: size }} />
            ) : (
              <OptionCard
                label={itemLabel(id, ctx.learnLang, t)}
                size={size}
                onSelect={(info) => choose(id, info)}
                pulse={!solved && hint.show && id === left[0]}
                faded={!solved && hint.fade && !r.list.includes(id)}
                state={tried.includes(id) ? "tried" : undefined}
                bare
              >
                <Standing size={size}>
                  <ItemArt id={id} size={Math.round(size * 0.86)} />
                </Standing>
              </OptionCard>
            );
          }}
        </Shelf>
      </Under>
    </Frame>
  );
}

/** The basket with what is in it, and a place for each thing still missing. */
function Shopping({ list, got }: { list: string[]; got: string[] }) {
  const { w, h } = useRoom();
  const t = useActT();
  const size = Math.round(Math.min(h / BASKET, w * 0.44, 260));
  const n = list.length;
  const { cols, place } = placesFor(n, Math.min(w - size - 20, 420), size * BASKET * 0.9);
  return (
    <div className="flex items-center gap-5" aria-label={t("act.progress", { n: got.length, total: n })}>
      <Basket size={size}>
        <InBasket ids={got} size={size} />
      </Basket>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, ${place}px)` }}>
        {list.map((_, k) => (
          <Gap key={k} size={place} quiet>
            {got[k] && <ItemArt id={got[k]} size={Math.round(place * 0.76)} />}
          </Gap>
        ))}
      </div>
    </div>
  );
}
/** One or two rows of small places in a w × h room. */
function placesFor(n: number, w: number, h: number) {
  const cols = n <= 3 && w / n >= 44 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / cols);
  return { cols, place: Math.floor(Math.max(26, Math.min(64, (w - (cols - 1) * 8) / cols, (h - (rows - 1) * 8) / rows))) };
}

/** Fish swimming to and fro under water while the child keeps the list in mind. */
function SwimmingFish() {
  const reduce = useReducedMotionConfig();
  const { w: room, h: high } = useRoom();
  const w = Math.min(room, Math.round(high * 1.9));
  const h = Math.min(high, w);
  return (
    <div className="fk-sea relative overflow-hidden rounded-fk-lg" style={{ width: w, height: h }} aria-hidden>
      <SeaBed w={w} h={h} />
      {[0.14, 0.4, 0.62].map((top, k) => {
        const size = Math.round(Math.min(w * 0.24, h * [0.42, 0.36, 0.3][k]));
        const [a, b] = [w * 0.06, w * 0.94 - size];
        // Each swims to one side, turns round, and comes back.
        return (
          <motion.span
            key={k}
            className="absolute block"
            style={{ top: h * top, width: size }}
            initial={{ x: k % 2 ? b : a, scaleX: k % 2 ? 1 : -1 }}
            animate={reduce ? undefined : { x: k % 2 ? [b, a, a, b, b] : [a, b, b, a, a], scaleX: k % 2 ? [1, 1, -1, -1, 1] : [-1, -1, 1, 1, -1] }}
            transition={{ duration: 9 + k * 2, times: [0, 0.46, 0.5, 0.96, 1], repeat: Infinity, ease: "easeInOut" }}
          >
            <SoftFish />
          </motion.span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- n_back
export function NBackPlayer({ rounds, onDone }: PlayerProps<"n_back">) {
  return <NBackStream r={rounds[0]} onDone={onDone} />;
}

/**
 * One picture at a time. The first n are only looked at; from then on, for each picture: "Is it the same as n
 * pictures ago?" (and, with places, "Is it in the same place?"). Yes / No, no clock.
 */
function NBackStream({ r, onDone }: { r: NBackRound; onDone: () => void }) {
  const t = useActT();
  const [i, setI] = useState(0);
  const questions = nBackQuestions(r);
  const total = r.n + questions.length;
  const nextItem = () => (i + 1 < r.seq.length ? setI(i + 1) : onDone());
  const stage = <NBackStage r={r} at={i} />;

  if (i < r.n)
    return (
      <Frame prompt={t("act.skill.nback.look")} speakKey={`look${i}`} done={i} total={total} action={<ActionButton label={t("act.next")} onSelect={nextItem} />} fit={[200, 150]}>
        {stage}
      </Frame>
    );
  const mine = questions.filter((q) => q.at === i);
  const before = r.n + questions.findIndex((q) => q.at === i);
  const specs = mine.map((q): ChoiceSpec => ({
    answer: q.yes ? "yes" : "no",
    options: ["yes", "no"],
    prompt: q.ask === "picture" ? (r.n === 1 ? t("act.skill.nback.same") : t("act.skill.nback.same.n", { n: r.n })) : r.n === 1 ? t("act.skill.nback.place") : t("act.skill.nback.place.n", { n: r.n }),
    stage,
    share: 0.54,
    max: 180,
    label: (id) => t(`act.skill.${id}`),
    art: (id, size) => <YesNo id={id} size={size} />,
  }));
  return <ChoiceEngine key={i} rounds={specs} offset={before} total={total} onDone={nextItem} />;
}

/**
 * The picture now, big. The cards before it lie face down beside it, and the one that is asked about is marked: so the
 * child sees what "two pictures ago" means. With places: the picture in its cell of the 3×3 grid.
 */
function NBackStage({ r, at }: { r: NBackRound; at: number }) {
  const { w, h } = useRoom();
  if (r.cells) {
    const cell = Math.floor(Math.min(104, (Math.min(w, h) - 36) / 3));
    return (
      <div className="fk-tray grid grid-cols-3 gap-2 p-2.5" aria-hidden>
        {Array.from({ length: 9 }, (_, c) => (
          <span key={c} className="fk-cell grid place-items-center" style={{ width: cell, height: cell }}>
            {r.cells![at] === c && <ItemArt id={r.seq[at]} size={Math.round(cell * 0.76)} />}
          </span>
        ))}
      </div>
    );
  }
  const before = Math.min(r.n, at);
  const size = Math.floor(Math.max(76, Math.min(200, h, (w - before * 12) / (1 + before * 0.6))));
  const small = Math.round(size * 0.58);
  return (
    <div className="flex items-end gap-3" aria-hidden>
      {Array.from({ length: before }, (_, k) => (
        <span key={k} className={k === 0 && before === r.n ? "fk-asked" : ""} style={{ width: small, height: small, borderRadius: small * 0.2 }}>
          <CardBack size={small} />
        </span>
      ))}
      <span className="fk-show grid place-items-center" style={{ width: size, height: size }}>
        <ItemArt id={r.seq[at]} size={Math.round(size * 0.76)} />
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- pairs_recall
export function PairsRecallPlayer({ rounds, onDone }: PlayerProps<"pairs_recall">) {
  const t = useActT();
  const r = rounds[0];
  const [q, setQ] = useState<number | "look">("look");
  const total = 1 + r.ask.length;
  if (q === "look")
    return (
      <Frame prompt={t("act.skill.recall.look")} speakKey="look" done={0} total={total} action={<ActionButton label={t("act.ready")} onSelect={() => setQ(0)} />} fit={[Math.ceil(r.people.length / 2) * 84, Math.ceil(r.people.length / 4) * 84]}>
        <Cards ids={r.people} max={330} ratio={0.56} gap={14}>
          {(p, size, k) => (
            <Order person={p} w={size}>
              <ItemArt id={r.foods[k]} size={Math.round(size * 0.34)} />
            </Order>
          )}
        </Cards>
      </Frame>
    );
  const a = r.ask[q];
  const spec: ChoiceSpec = { answer: r.foods[a.person], options: a.options, prompt: t("act.skill.recall.ask"), stage: <Asked person={r.people[a.person]} food={r.foods[a.person]} />, share: 0.44 };
  return <ChoiceEngine key={q} rounds={[spec]} offset={1 + q} total={total} onDone={() => (q + 1 < r.ask.length ? setQ(q + 1) : onDone())} />;
}

/** Somebody, and what they ask for in the bubble beside them (`w` px wide, a little more than half as high). */
const Order = ({ person, w, children }: { person: string; w: number; children: ReactNode }) => (
  <span className="fk-tray flex shrink-0 items-center justify-center" style={{ width: w, height: Math.round(w * 0.56), gap: w * 0.05, borderRadius: w * 0.12 }} aria-hidden>
    <span className="leading-none" style={{ fontSize: w * 0.34 }}>
      {person}
    </span>
    <span className="fk-talk grid place-items-center font-extrabold leading-none text-muted" style={{ width: w * 0.42, height: w * 0.42, fontSize: w * 0.22 }}>
      {children}
    </span>
  </span>
);
/** The question: what did this one ask for? The food comes into the bubble once it is found. */
function Asked({ person, food }: { person: string; food: string }) {
  const { w, h } = useRoom();
  const solved = useSolved();
  const wide = Math.round(Math.min(w, h / 0.56, 380));
  return (
    <Order person={person} w={wide}>
      {solved ? (
        <span className="fk-pop">
          <ItemArt id={food} size={Math.round(wide * 0.34)} />
        </span>
      ) : (
        "?"
      )}
    </Order>
  );
}
