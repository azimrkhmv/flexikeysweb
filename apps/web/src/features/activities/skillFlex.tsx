"use client";

import { motion } from "motion/react";
import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { ItemArt, itemLabel } from "@/components/ItemArt";
import { ringStyle, SORT_BY_COLOUR_FRAME } from "@/content/taskColors";
import { VOCAB } from "@/content/vocab";
import { usePlay } from "@/features/play/context";
import { colorWord, oppositeKind, parseCard, sortBox, type CardRule, type SortRule } from "@/lib/games/flexibility";
import { ChoiceEngine, PromptCard, type ChoiceSpec } from "./choice";
import { HowTo, useActT, useHowTo } from "./kit";
import { bestGrid, useRoom, type Box } from "./room";
import type { PlayerProps } from "./skillKit";

// Players of the new Flexibility games (games spec 8 Nov 2026, §6.3).

// ---------------------------------------------------------------- switch_sort
/**
 * One card after another into the boxes. A yellow frame: sort by colour; a frame with stars: sort by shape. While the
 * rule is said, it also stands beside the card in a picture and a word. At the steps where only the frame tells it, a
 * short example first says what the two frames mean, and the picture comes back after a mistake.
 */
export function SwitchSortPlayer({ rounds, onDone }: PlayerProps<"switch_sort">) {
  const t = useActT();
  const how = useHowTo("switch_sort");
  const r = rounds[0];
  const [missed, setMissed] = useState(-1);
  if (!how.ready) return null;
  if (!r.said && how.show) {
    const of = (rule: SortRule) => r.cards[r.rules.indexOf(rule)];
    const view = (rule: SortRule) => (
      <div className="flex items-center gap-7" aria-hidden>
        <RuleFrame card={of(rule)} rule={rule} />
        <RuleBadge rule={rule} fresh />
      </div>
    );
    const both = (
      <div className="flex items-center gap-9" aria-hidden>
        <RuleFrame card={of("color")} rule="color" />
        <RuleFrame card={of("shape")} rule="shape" />
      </div>
    );
    return (
      <HowTo
        onPlay={how.done}
        steps={[
          { say: t("act.howto.switch.1"), view: view("color") },
          { say: t("act.howto.switch.2"), view: view("shape") },
          { say: t("act.howto.switch.3"), view: both },
        ]}
      />
    );
  }
  const specs = r.cards.map(
    (card, i): ChoiceSpec => ({
      answer: sortBox(r.boxes, card, r.rules[i])!,
      options: r.boxes,
      prompt: t(r.said ? `act.skill.switch.${r.rules[i]}` : "act.skill.switch.frame"),
      onPick: (_, correct) => !correct && setMissed(i),
      stage: (
        <Beside>
          <RuleFrame card={card} rule={r.rules[i]} />
          {(r.said || missed === i) && <RuleBadge rule={r.rules[i]} fresh={missed === i || r.rules[i] !== r.rules[i - 1]} />}
        </Beside>
      ),
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** A card and the sign of its rule: side by side, or one above the other in a room higher than it is wide. */
function Beside({ children }: { children: ReactNode }) {
  const { w, h } = useRoom();
  return <div className={`flex items-center ${h > w ? "flex-col gap-3" : "gap-7"}`}>{children}</div>;
}
/** The size of the card in it. */
const besideSize = ({ w, h }: Box, scale: number) => Math.round(Math.max(76, Math.min(h > w ? h * 0.46 : h, w * (h > w ? 0.72 : 0.48), 200 * scale)));

/** The card in its frame: thick yellow for colour, lavender with a star in each corner for shape. */
function RuleFrame({ card, rule }: { card: string; rule: SortRule }) {
  const ctx = usePlay();
  const t = useActT();
  const { w, h } = useRoom();
  const s = besideSize({ w, h: h > w ? h : h - 28 }, ctx.profile.targetScale);
  return (
    <div
      className={`relative grid shrink-0 place-items-center rounded-fk-lg bg-surface ${rule === "color" ? "fk-task-ring border-[10px]" : "border-[10px] border-dotted border-hill2"}`}
      style={{ width: s, height: s, ...(rule === "color" ? { ...ringStyle("frame-colour"), borderColor: SORT_BY_COLOUR_FRAME } : {}) }}
      role="img"
      aria-label={`${itemLabel(card, ctx.learnLang, t)}. ${t(`act.skill.switch.${rule}`)}`}
    >
      <ItemArt id={card} size={Math.round((s - 20) * 0.74)} />
      {rule === "shape" &&
        ["-left-5 -top-5", "-right-5 -top-5", "-left-5 -bottom-5", "-right-5 -bottom-5"].map((at) => (
          <span key={at} className={`absolute ${at} text-3xl leading-none`} aria-hidden>
            ⭐
          </span>
        ))}
    </div>
  );
}

// ---------------------------------------------------------------- opposite
export function OppositePlayer({ rounds, onDone }: PlayerProps<"opposite">) {
  const ctx = usePlay();
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => {
      if (r.ink)
        return {
          answer: r.answer,
          options: r.options,
          prompt: t("act.skill.opposite.ink"),
          stage: <InkWord word={colorWord(r.prompt, ctx.learnLang)} ink={VOCAB[r.ink].color!} ring={`word-${r.ink.replace(/^c_/, "")}`} />,
        };
      const kind = oppositeKind(r.prompt); // size, shade or arrow: the question says which opposite (B266)
      return { answer: r.answer, options: r.options, prompt: t(kind ? `act.skill.opposite.${kind}` : "act.skill.opposite"), ...(kind
        ? { stage: <PromptCard id={r.prompt} art={(px) => <ScaledArt id={r.prompt} place="shown" px={px} />} />, art: (id: string, px: number) => <ScaledArt id={id} place="cards" px={Math.round(px * 0.74)} /> }
        : { stage: <PromptCard id={r.prompt} /> }) };
    }),
  );
  const [px, setPx] = useState<Px>({});
  const scale = useMemo(() => ({ px, setPx }), [px]);
  return (
    <OneScale value={scale}>
      <ChoiceEngine rounds={specs} onDone={onDone} />
    </OneScale>
  );
}

/**
 * The shape shown and the shapes to pick are drawn to one scale, the smaller of their two places: big is always bigger
 * than small. The bubble is larger than the cards, so on a phone a small heart in it was as big as a big one below (B266).
 */
type Px = { shown?: number; cards?: number };
const OneScale = createContext<{ px: Px; setPx: (next: (was: Px) => Px) => void }>({ px: {}, setPx: () => {} });
function ScaledArt({ id, place, px }: { id: string; place: keyof Px; px: number }) {
  const { px: all, setPx } = useContext(OneScale);
  useLayoutEffect(() => setPx((was) => (was[place] === px ? was : { ...was, [place]: px })), [place, px, setPx]);
  return <ItemArt id={id} size={Math.min(px, all.shown ?? px, all.cards ?? px)} />;
}

/** A colour word written in another colour (a thin outline keeps light inks readable). */
function InkWord({ word, ink, ring }: { word: string; ink: string; ring: string }) {
  const { w, h } = useRoom();
  return (
    <p
      className="fk-show px-9 py-6 text-center font-extrabold uppercase leading-none"
      style={{ color: ink, fontSize: Math.max(32, Math.min(104, (w - 72) / (word.length * 0.78), h - 60)), WebkitTextStroke: "1.5px color-mix(in srgb, var(--ink) 35%, transparent)" }}
    >
      <span className="fk-task-ring" style={ringStyle(ring)}>
        {word}
      </span>
    </p>
  );
}

// ---------------------------------------------------------------- secret_rule
/**
 * A card to put under one of the four cards on the table, by colour, shape, number or size. B157 (Update 6): the
 * founders found a rule that is never said, and changes without warning, impossible for a child. Now the rule is said
 * with every card and shown beside it (a badge), and a change starts with "New rule!". The switching itself (the
 * flexibility) stays. A short example plays before the game the first times. A right card glows; a card that does not
 * fit only slides back softly.
 */
export function SecretRulePlayer({ rounds, onDone }: PlayerProps<"secret_rule">) {
  const t = useActT();
  const how = useHowTo("secret_rule");
  const r = rounds[0];
  const [misses, setMisses] = useState(0);
  const fits = (card: string, rule: CardRule) => r.keys.find((k) => parseCard(k)[rule] === parseCard(card)[rule])!;
  if (!how.ready) return null;
  if (how.show) {
    // The example uses a later card of the first rule, so it does not give away the first card's place.
    const ex = Math.max(0, r.cards.findIndex((c, i) => i > 0 && r.rules[i] === r.rules[0] && fits(c, r.rules[0]) !== fits(r.cards[0], r.rules[0])));
    return <SecretHowTo card={r.cards[ex]} keys={r.keys} rule={r.rules[ex]} answer={fits(r.cards[ex], r.rules[ex])} onPlay={how.done} />;
  }
  const specs = r.cards.map((card, i): ChoiceSpec => {
    const rule = r.rules[i];
    const fresh = i > 0 && rule !== r.rules[i - 1];
    return {
      answer: fits(card, rule),
      options: r.keys,
      prompt: fresh ? `${t("act.skill.secret.new")} ${t(`act.skill.secret.${rule}`)}` : t(`act.skill.secret.${rule}`),
      quietMiss: true,
      onPick: (_, correct) => !correct && setMisses((m) => m + 1),
      stage: (
        <Beside>
          <SlideBack id={card} misses={misses} />
          <RuleBadge rule={rule} fresh={fresh} />
        </Beside>
      ),
    };
  });
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

const RULE_ICON: Record<CardRule, string> = { color: "🎨", shape: "🔷", count: "🔢", size: "📏" };
/** The rule now: a picture and a word; a new rule comes in with a little bounce. */
function RuleBadge({ rule, fresh }: { rule: CardRule; fresh?: boolean }) {
  const t = useActT();
  const { h } = useRoom();
  const s = Math.max(18, Math.min(26, h * 0.13));
  return (
    <motion.span
      key={rule}
      className="fk-sign flex shrink-0 flex-col items-center px-5 py-4 font-extrabold leading-tight text-ink"
      style={{ fontSize: s, gap: s * 0.35 }}
      initial={fresh ? { scale: 0.7, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 18 }}
      data-rule={rule}
    >
      <span className="leading-none" style={{ fontSize: s * 2.4 }} aria-hidden>
        {RULE_ICON[rule]}
      </span>
      {t(`act.skill.rule.${rule}`)}
    </motion.span>
  );
}

/** B157: the example: the card, the four cards, the rule, then the card under the one that fits. */
function SecretHowTo({ card, keys, rule, answer, onPlay }: { card: string; keys: string[]; rule: CardRule; answer: string; onPlay: () => void }) {
  const t = useActT();
  const view = (badge: boolean, placed: boolean) => <SecretView card={card} keys={keys} rule={rule} answer={answer} badge={badge} placed={placed} />;
  return (
    <HowTo
      onPlay={onPlay}
      steps={[
        { say: t("act.howto.secret.1"), view: view(false, false) },
        { say: t(`act.skill.secret.${rule}`), view: view(true, false) },
        { say: t("act.howto.secret.3"), view: view(true, true) },
        { say: t("act.howto.secret.4"), view: view(true, true) },
      ]}
    />
  );
}
function SecretView({ card, keys, rule, answer, badge, placed }: { card: string; keys: string[]; rule: CardRule; answer: string; badge: boolean; placed: boolean }) {
  const { w, h } = useRoom();
  // The card and the rule on top, the four cards in a row, and a low place under each of them.
  const { size } = bestGrid(keys.length, w, h * 0.42, 130, { gap: 10, maxCols: keys.length });
  const s = Math.round(Math.max(56, Math.min(h * 0.34, 130)));
  const under = Math.round(size * 0.44);
  return (
    <div className="flex flex-col items-center gap-3" aria-hidden>
      <div className="flex items-center gap-6">
        <span className={`fk-show grid place-items-center transition-opacity duration-500 ${placed ? "opacity-30" : ""}`} style={{ width: s, height: s }}>
          <ItemArt id={card} size={Math.round(s * 0.8)} />
        </span>
        {badge && <RuleBadge rule={rule} fresh />}
      </div>
      <div className="flex justify-center gap-2.5">
        {keys.map((k) => {
          const here = placed && k === answer;
          return (
            <span key={k} className="flex flex-col items-center gap-1.5">
              <span className={`fk-opt grid place-items-center ${here ? "fk-opt-ok" : ""}`} style={{ width: size, height: size }}>
                <ItemArt id={k} size={Math.round(size * 0.72)} />
              </span>
              <span className="grid place-items-center" style={{ height: under }}>
                {here && (
                  <span className="fk-pop">
                    <ItemArt id={card} size={under} />
                  </span>
                )}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** The card to place: on each miss it slides towards the table and back. */
function SlideBack({ id, misses }: { id: string; misses: number }) {
  const ctx = usePlay();
  const s = besideSize(useRoom(), ctx.profile.targetScale);
  return (
    <motion.div
      key={misses}
      className="fk-show grid shrink-0 place-items-center"
      style={{ width: s, height: s }}
      initial={{ y: 0 }}
      animate={{ y: misses ? [0, 26, 0] : 0 }}
      transition={{ duration: 0.55, ease: "easeInOut" }}
    >
      <ItemArt id={id} size={Math.round(s * 0.82)} />
    </motion.div>
  );
}
