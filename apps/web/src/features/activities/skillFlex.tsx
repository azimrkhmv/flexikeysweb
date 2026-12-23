"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { ItemArt, itemLabel, times } from "@/components/ItemArt";
import { ringStyle, SORT_BY_COLOUR_FRAME } from "@/content/taskColors";
import { VOCAB } from "@/content/vocab";
import { usePlay } from "@/features/play/context";
import { colorWord, parseCard, sortBox, type CardRule, type SortRule } from "@/lib/games/flexibility";
import { ChoiceEngine, PromptCard, type ChoiceSpec } from "./choice";
import { denseSize, fitSize, HowTo, sizeFor, useActT, useHowTo } from "./kit";
import type { PlayerProps } from "./skillKit";

// Players of the new Flexibility games (games spec 8 Nov 2026, §6.3).

// ---------------------------------------------------------------- switch_sort
/**
 * One card after another into the boxes. A yellow frame: sort by colour; a frame with stars: sort by shape. While the
 * rule is said, it also stands beside the card in a picture and a word. At the steps where only the frame tells it, a
 * short example first says what the two frames mean, and the picture comes back after a mistake.
 */
export function SwitchSortPlayer({ rounds, onDone }: PlayerProps<"switch_sort">) {
  const ctx = usePlay();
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
      size: fitSize(Math.round(150 * ctx.profile.targetScale), r.boxes.length),
      onPick: (_, correct) => !correct && setMissed(i),
      stage: (
        <div className="flex items-center gap-7">
          <RuleFrame card={card} rule={r.rules[i]} />
          {(r.said || missed === i) && <RuleBadge rule={r.rules[i]} fresh={missed === i || r.rules[i] !== r.rules[i - 1]} />}
        </div>
      ),
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** The card in its frame: thick yellow for colour, lavender with a star in each corner for shape. */
function RuleFrame({ card, rule }: { card: string; rule: SortRule }) {
  const ctx = usePlay();
  const t = useActT();
  const s = `min(${sizeFor(ctx, 130)}px, 17dvh)`;
  return (
    <div
      className={`relative grid place-items-center rounded-fk-lg bg-surface ${rule === "color" ? "fk-task-ring border-[10px]" : "border-[10px] border-dotted border-hill2"}`}
      style={{ width: s, height: s, ...(rule === "color" ? { ...ringStyle("frame-colour"), borderColor: SORT_BY_COLOUR_FRAME } : {}) }}
      role="img"
      aria-label={`${itemLabel(card, ctx.learnLang, t)}. ${t(`act.skill.switch.${rule}`)}`}
    >
      <ItemArt id={card} size={times(s, 0.6)} />
      {rule === "shape" &&
        ["-left-4 -top-4", "-right-4 -top-4", "-left-4 -bottom-4", "-right-4 -bottom-4"].map((at) => (
          <span key={at} className={`absolute ${at} text-2xl leading-none`} aria-hidden>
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
      const size = denseSize(ctx, r.options.length, 130);
      if (r.ink)
        return {
          answer: r.answer,
          options: r.options,
          prompt: t("act.skill.opposite.ink"),
          size,
          stage: <InkWord word={colorWord(r.prompt, ctx.learnLang)} ink={VOCAB[r.ink].color!} ring={`word-${r.ink.replace(/^c_/, "")}`} />,
        };
      return { answer: r.answer, options: r.options, prompt: t("act.skill.opposite"), size, stage: <PromptCard id={r.prompt} size={`min(${sizeFor(ctx, 150)}px, 18dvh)`} /> };
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

/** A colour word written in another colour (a thin outline keeps light inks readable). */
function InkWord({ word, ink, ring }: { word: string; ink: string; ring: string }) {
  return (
    <p
      className="fk-show px-8 py-5 text-center font-extrabold uppercase leading-none"
      style={{ color: ink, fontSize: "clamp(2.5rem, 9vw, 4.5rem)", WebkitTextStroke: "1.5px color-mix(in srgb, var(--ink) 35%, transparent)" }}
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
  const ctx = usePlay();
  const t = useActT();
  const how = useHowTo("secret_rule");
  const r = rounds[0];
  const [misses, setMisses] = useState(0);
  // Two by two on a phone, so the small shapes on the cards can be counted.
  const size = `max(76px, min(${fitSize(Math.round(130 * ctx.profile.targetScale), 2)}, 16dvh))`;
  const fits = (card: string, rule: CardRule) => r.keys.find((k) => parseCard(k)[rule] === parseCard(card)[rule])!;
  if (!how.ready) return null;
  if (how.show) {
    // The example uses a later card of the first rule, so it does not give away the first card's place.
    const ex = Math.max(0, r.cards.findIndex((c, i) => i > 0 && r.rules[i] === r.rules[0] && fits(c, r.rules[0]) !== fits(r.cards[0], r.rules[0])));
    return <SecretHowTo card={r.cards[ex]} keys={r.keys} rule={r.rules[ex]} answer={fits(r.cards[ex], r.rules[ex])} size={size} onPlay={how.done} />;
  }
  const specs = r.cards.map((card, i): ChoiceSpec => {
    const rule = r.rules[i];
    const fresh = i > 0 && rule !== r.rules[i - 1];
    return {
      answer: fits(card, rule),
      options: r.keys,
      prompt: fresh ? `${t("act.skill.secret.new")} ${t(`act.skill.secret.${rule}`)}` : t(`act.skill.secret.${rule}`),
      size,
      quietMiss: true,
      onPick: (_, correct) => !correct && setMisses((m) => m + 1),
      stage: (
        <div className="flex items-center gap-4">
          <SlideBack id={card} misses={misses} />
          <RuleBadge rule={rule} fresh={fresh} />
        </div>
      ),
    };
  });
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

const RULE_ICON: Record<CardRule, string> = { color: "🎨", shape: "🔷", count: "🔢", size: "📏" };
/** The rule now: a picture and a word; a new rule comes in with a little bounce. */
function RuleBadge({ rule, fresh }: { rule: CardRule; fresh?: boolean }) {
  const t = useActT();
  return (
    <motion.span
      key={rule}
      className="flex flex-col items-center gap-1 rounded-fk-lg bg-sun-soft px-4 py-3 text-lg font-extrabold text-ink shadow-soft"
      initial={fresh ? { scale: 0.7, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 18 }}
      data-rule={rule}
    >
      <span className="text-4xl leading-none" aria-hidden>
        {RULE_ICON[rule]}
      </span>
      {t(`act.skill.rule.${rule}`)}
    </motion.span>
  );
}

/** B157: the example: the card, the four cards, the rule, then the card under the one that fits. */
function SecretHowTo({ card, keys, rule, answer, size, onPlay }: { card: string; keys: string[]; rule: CardRule; answer: string; size: string; onPlay: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const s = `min(${sizeFor(ctx, 110)}px, 14dvh)`;
  const view = (badge: boolean, placed: boolean) => (
    <div className="flex flex-col items-center gap-3" aria-hidden>
      <div className="flex items-center gap-4">
        <span className={`grid place-items-center rounded-fk-lg border-4 border-surface bg-surface-2 shadow-soft transition-opacity duration-500 ${placed ? "opacity-30" : ""}`} style={{ width: s, height: s }}>
          <ItemArt id={card} size={times(s, 0.8)} />
        </span>
        {badge && <RuleBadge rule={rule} fresh />}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {keys.map((k) => (
          <span key={k} className="flex flex-col items-center gap-1.5">
            <span className={`grid place-items-center fk-opt transition ${placed && k === answer ? "fk-opt-ok" : ""}`} style={{ width: size, height: size }}>
              <ItemArt id={k} size={times(size, 0.62)} />
            </span>
            <span className="grid place-items-center rounded-xl" style={{ width: size, height: `calc(${size} * 0.55)` }}>
              {placed && k === answer && <ItemArt id={card} size={times(size, 0.45)} />}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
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

/** The card to place: on each miss it slides towards the table and back. */
function SlideBack({ id, misses }: { id: string; misses: number }) {
  const ctx = usePlay();
  const s = `min(${sizeFor(ctx, 130)}px, 17dvh)`;
  return (
    <motion.div
      key={misses}
      className="grid place-items-center rounded-fk-lg border-4 border-surface bg-surface-2 shadow-soft"
      style={{ width: s, height: s }}
      initial={{ y: 0 }}
      animate={{ y: misses ? [0, 26, 0] : 0 }}
      transition={{ duration: 0.55, ease: "easeInOut" }}
    >
      <ItemArt id={id} size={times(s, 0.8)} />
    </motion.div>
  );
}
