"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { ItemArt, itemLabel } from "@/components/ItemArt";
import { VOCAB } from "@/content/vocab";
import { usePlay } from "@/features/play/context";
import type { SceneRound } from "@/lib/types";
import { ActionButton, answer, Frame, Listen, OptionCard, optionsFor, pick, shuffle, sizeFor, useActT, useClock, useHint } from "./kit";
import type { EngineProps } from "./registry";
import { Cards, LEAST, Under, useRoom, type Fit } from "./room";
import { SceneArt, Things, WordSign } from "./things";

// Archetype A (Prompt & Options) and D (Scene & Trigger): one answer among options.

export interface ChoiceSpec {
  answer: string;
  options: string[];
  prompt: string;
  speak?: [string, "learn" | "ui"][];
  /** What the question is about. It asks `useRoom()` how big it may be: `share` of the game's room (0.4). */
  stage?: ReactNode;
  share?: number;
  /** The least height of the stage, in px, on a very low screen. */
  least?: number;
  /** Show the word (learning language) under each option. */
  labels?: boolean;
  /** The biggest an option card gets (px, times the child's own picture size). The room decides the rest. */
  max?: number;
  /** A picture other than ItemArt (a story page). `right`: the round is solved and this is its answer. */
  art?: (id: string, size: number, right: boolean) => ReactNode;
  /** The picture alone is the card (a balloon): no white card behind it. */
  bare?: boolean;
  label?: (id: string) => string;
  /** A wrong pick leaves the option as it was (Secret Rule: the card only slides back, spec §6.3). */
  quietMiss?: boolean;
  /** Told about every pick (the stage can react to it). */
  onPick?: (id: string, correct: boolean) => void;
  /** Cards wider than high (an amount of money): their height for each px of width. */
  ratio?: number;
  /** Places the option cards itself (Number Line Jump: over the marks of the line), and the least room it needs. */
  layout?: (card: (id: string, size: number) => ReactNode) => ReactNode;
  fit?: Fit;
  wide?: boolean;
}

export function ChoiceEngine({ rounds, onDone, offset = 0, total }: { rounds: ChoiceSpec[]; onDone: () => void; offset?: number; total?: number }) {
  const [i, setI] = useState(0);
  return (
    <ChoiceRound
      key={i}
      spec={rounds[i]}
      index={offset + i}
      total={total ?? rounds.length}
      last={offset + i + 1 >= (total ?? rounds.length)}
      onNext={() => (i + 1 < rounds.length ? setI(i + 1) : onDone())}
    />
  );
}

/** Whether the round is solved: the picture a question is about then shows the answer in its empty place. */
const Solved = createContext(false);
export const useSolved = () => useContext(Solved);

/** The height of the word under a card. */
const FOOT = 34;

function ChoiceRound({ spec, index, total, last, onNext }: { spec: ChoiceSpec; index: number; total: number; last: boolean; onNext: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const [solved, setSolved] = useState(false);
  const [tried, setTried] = useState<string[]>([]);
  const hint = useHint(() => ctx.say(spec.prompt, ctx.uiLang));
  const label = spec.label ?? ((id: string) => itemLabel(id, ctx.learnLang, t));
  const n = spec.options.length;

  const choose = (id: string, info: Parameters<typeof answer>[1]["info"]) => {
    if (solved) return;
    const correct = id === spec.answer;
    answer(ctx, { target: spec.answer, actual: id, correct, latencyMs: clock.ms(), info });
    spec.onPick?.(id, correct);
    if (correct) setSolved(true);
    else {
      if (!spec.quietMiss) setTried((x) => [...x, id]);
      hint.miss();
    }
  };

  const card = (id: string, size: number) => (
    <OptionCard
      key={id}
      label={label(id)}
      size={size}
      height={spec.ratio && Math.max(LEAST, Math.round(size * spec.ratio))}
      onSelect={(info) => choose(id, info)}
      pulse={!solved && hint.show && id === spec.answer}
      faded={!solved && hint.fade && id !== spec.answer}
      state={solved && id === spec.answer ? "solved" : tried.includes(id) ? "tried" : undefined}
      bare={spec.bare}
    >
      {spec.art ? spec.art(id, size, solved && id === spec.answer) : <ItemArt id={id} size={Math.round(size * 0.74)} />}
    </OptionCard>
  );

  // Few cards stand as far apart as this child's hands need; a big board needs its room for the cards.
  const gap = n > 6 ? 12 : 12 + ctx.profile.spacing;
  const foot = spec.labels ? FOOT : 0;
  const cards = spec.layout ? (
    spec.layout(card)
  ) : (
    <Cards ids={spec.options} max={Math.round((spec.max ?? (n <= 2 ? 230 : 200)) * ctx.profile.targetScale)} gap={gap} ratio={spec.ratio} foot={foot}>
      {(id, size) =>
        spec.labels ? (
          <div className="flex flex-col items-center gap-1.5" style={{ width: size }}>
            {card(id, size)}
            <Word text={label(id)} size={size} wide={size + 8} />
          </div>
        ) : (
          card(id, size)
        )
      }
    </Cards>
  );
  // On the smallest phone four cards stand in a row (three with words), each at its least size.
  const rows = Math.ceil(n / (spec.labels ? 3 : 4));
  const least = rows * (LEAST + foot) + (rows - 1) * 12;
  const stage = spec.stage ? (spec.least ?? 96) : 0;

  return (
    <Frame
      prompt={spec.prompt}
      speak={spec.speak}
      speakKey={`r${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={onNext} pulse />}
      fit={spec.fit ?? (stage ? [stage + 12 + least, Math.max(stage, least)] : least)}
      wide={spec.wide}
    >
      <Solved value={solved}>
        {spec.stage ? (
          <Under picture={spec.stage} share={spec.share}>
            {cards}
          </Under>
        ) : (
          cards
        )}
      </Solved>
    </Frame>
  );
}

/** The word under a card, never wider than its place: a long one stands in two rows or gets smaller letters. */
function Word({ text, size, wide }: { text: string; size: number; wide: number }) {
  const fits = (letters: number) => (wide - 4) / (letters * 0.6);
  const one = fits(text.length);
  const row = one >= 14 || !text.includes(" ");
  const px = row ? Math.min(one, Math.max(15, Math.min(20, size * 0.15))) : Math.min(14, fits(Math.max(...text.split(" ").map((s) => s.length))));
  return (
    <span className={`text-center font-bold text-muted ${row ? "whitespace-nowrap leading-7" : "leading-[1.05]"}`} style={{ width: wide, fontSize: Math.max(11, px) }}>
      {text}
    </span>
  );
}

/** The picture a question is about, in Cloudy's thought bubble: it looks different from the cards to press. */
export function PromptCard({ id, art }: { id: string; art?: (size: number) => ReactNode }) {
  const ctx = usePlay();
  const { w, h } = useRoom();
  const s = Math.round(Math.max(76, Math.min(w, h, sizeFor(ctx, 210))));
  return (
    <div className="fk-show fk-think grid place-items-center" style={{ width: s, height: s, borderRadius: s * 0.26 }}>
      {art ? art(Math.round(s * 0.76)) : <ItemArt id={id} size={Math.round(s * 0.76)} />}
    </div>
  );
}

export function FindSame({ activity, onDone }: EngineProps<"find_same">) {
  const ctx = usePlay();
  const t = useActT();
  const [rounds] = useState(() =>
    pick(activity.items, 4).map((a): ChoiceSpec => ({ answer: a, options: optionsFor(a, activity.items, ctx.profile.optionCount), prompt: t("act.find_same"), stage: <PromptCard id={a} /> })),
  );
  return <ChoiceEngine rounds={rounds} onDone={onDone} />;
}

/** The word to listen to: the button to hear it again; `show`: the word itself, as extra help (`only` the word on a device that cannot say it). */
export const Heard = ({ word, show, only }: { word: string; show?: boolean; only?: boolean }) => (
  <div className="flex items-center justify-center gap-5">
    {!only && <Listen text={word} />}
    {show && <WordSign>{word}</WordSign>}
  </div>
);

export function ListenPick({ activity, onDone }: EngineProps<"listen_pick">) {
  const ctx = usePlay();
  const t = useActT();
  const [rounds] = useState(() =>
    pick(activity.items, 4).map((a): ChoiceSpec => {
      const word = VOCAB[a].word[ctx.learnLang];
      return {
        answer: a,
        options: optionsFor(a, activity.items, ctx.profile.optionCount),
        prompt: t("act.listen_pick"),
        speak: [[t("act.listen_pick"), "ui"], [word, "learn"]],
        // Pre-readers rely on audio; the word is shown only as extra help.
        stage: <Heard word={word} show={ctx.profile.hintLevel >= 2} />,
        share: 0.3,
        least: 76,
      };
    }),
  );
  return <ChoiceEngine rounds={rounds} onDone={onDone} />;
}

export function Count({ activity, onDone }: EngineProps<"count">) {
  const ctx = usePlay();
  const t = useActT();
  const [rounds] = useState(() => {
    const pool = Array.from({ length: activity.max }, (_, k) => `n_${k + 1}`);
    return shuffle(pool)
      .slice(0, 4)
      .map((ans, r): ChoiceSpec => ({
        answer: ans,
        options: optionsFor(ans, pool, ctx.profile.optionCount).sort((a, b) => Number(a.slice(2)) - Number(b.slice(2))),
        prompt: t("act.count"),
        stage: <Things id={activity.items[r % activity.items.length]} n={Number(ans.slice(2))} />,
        share: 0.5,
      }));
  });
  return <ChoiceEngine rounds={rounds} onDone={onDone} />;
}

export function sceneSpec(r: SceneRound, lang: keyof SceneRound["prompt"], optionCount: number): ChoiceSpec {
  const others = r.options.filter((o) => o !== r.answer).slice(0, Math.max(1, optionCount - 1));
  return {
    answer: r.answer,
    options: shuffle([r.answer, ...others]),
    prompt: r.prompt[lang],
    labels: true,
    stage: <ScenePanel scene={r.scene} />,
    share: 0.5,
    least: 120,
  };
}

/** The pictures of a small scene, standing in a landscape. */
function ScenePanel({ scene }: { scene: string }) {
  const { w, h } = useRoom();
  const wide = Math.min(w, 720);
  return <SceneArt scene={scene} w={wide} h={Math.max(110, Math.min(h, Math.round(wide * 0.56)))} />;
}

export function Scene({ activity, onDone }: EngineProps<"scene">) {
  const ctx = usePlay();
  const [rounds] = useState(() => activity.rounds.map((r) => sceneSpec(r, ctx.uiLang, ctx.profile.optionCount)));
  return <ChoiceEngine rounds={rounds} onDone={onDone} />;
}
