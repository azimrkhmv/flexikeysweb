"use client";

import { useState, type ReactNode } from "react";
import { ItemArt, itemLabel, times, type Size } from "@/components/ItemArt";
import { VOCAB } from "@/content/vocab";
import { usePlay } from "@/features/play/context";
import type { SceneRound } from "@/lib/types";
import { ActionButton, answer, DENSE_GAP, Frame, OptionCard, optionsFor, pick, shuffle, sizeFor, useActT, useClock, useHint } from "./kit";
import type { EngineProps } from "./registry";

// Archetype A (Prompt & Options) and D (Scene & Trigger): one answer among options.

export interface ChoiceSpec {
  answer: string;
  options: string[];
  prompt: string;
  speak?: [string, "learn" | "ui"][];
  stage?: ReactNode;
  /** Show the word (learning language) under each option. */
  labels?: boolean;
  /** Option card size (dense skill-game boards: a CSS length that shrinks on a phone), and a picture other than
   *  ItemArt (a story page). */
  size?: Size;
  art?: (id: string, size: Size) => ReactNode;
  label?: (id: string) => string;
  /** A wrong pick leaves the option as it was (Secret Rule: the card only slides back, spec §6.3). */
  quietMiss?: boolean;
  /** Told about every pick (the stage can react to it). */
  onPick?: (id: string, correct: boolean) => void;
  /** Wide option cards (an amount of money): their height; `size` is then the width. */
  height?: Size;
  /** Places the option cards itself (Number Line Jump: over the marks of the line). */
  layout?: (card: (id: string) => ReactNode) => ReactNode;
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

function ChoiceRound({ spec, index, total, last, onNext }: { spec: ChoiceSpec; index: number; total: number; last: boolean; onNext: () => void }) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const [solved, setSolved] = useState(false);
  const [tried, setTried] = useState<string[]>([]);
  const hint = useHint(() => ctx.say(spec.prompt, ctx.uiLang));
  const size = spec.size ?? sizeFor(ctx, spec.stage ? 120 : 140);
  const label = spec.label ?? ((id: string) => itemLabel(id, ctx.learnLang, t));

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

  const card = (id: string) => (
    <OptionCard
      key={id}
      label={label(id)}
      size={size}
      height={spec.height}
      onSelect={(info) => choose(id, info)}
      pulse={!solved && hint.show && id === spec.answer}
      faded={!solved && hint.fade && id !== spec.answer}
      state={solved && id === spec.answer ? "solved" : tried.includes(id) ? "tried" : undefined}
    >
      {spec.art ? spec.art(id, size) : <ItemArt id={id} size={times(size, 0.7)} />}
    </OptionCard>
  );

  return (
    <Frame
      prompt={spec.prompt}
      speak={spec.speak}
      speakKey={`r${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={onNext} pulse />}
    >
      {spec.stage}
      {spec.layout ? (
        spec.layout(card)
      ) : (
        <div className={`flex flex-wrap justify-center ${spec.options.length === 4 ? "max-sm:grid max-sm:grid-cols-[auto_auto]" : ""}`} style={{ gap: spec.size ? DENSE_GAP : 12 + ctx.profile.spacing }}>
          {spec.options.map((id) => (
            <div key={id} className="flex flex-col items-center gap-2">
              {card(id)}
              {spec.labels && <span className="text-lg font-bold text-muted short:text-base">{label(id)}</span>}
            </div>
          ))}
        </div>
      )}
    </Frame>
  );
}

export function PromptCard({ id, size }: { id: string; size?: Size }) {
  const ctx = usePlay();
  const s = size ?? sizeFor(ctx, 150);
  return (
    <div className="fk-show grid place-items-center" style={{ width: s, height: s }}>
      <ItemArt id={id} size={times(s, 0.74)} />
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
        stage: ctx.profile.hintLevel >= 2 ? <span className="rounded-full bg-sun-soft px-6 py-2 text-2xl font-extrabold text-ink">{word}</span> : undefined,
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
      .map((ans, r): ChoiceSpec => {
        const n = Number(ans.slice(2));
        const item = activity.items[r % activity.items.length];
        return {
          answer: ans,
          options: optionsFor(ans, pool, ctx.profile.optionCount).sort((a, b) => Number(a.slice(2)) - Number(b.slice(2))),
          prompt: t("act.count"),
          stage: (
            <div className="flex max-w-xl flex-wrap justify-center gap-3 fk-show p-5">
              {Array.from({ length: n }, (_, k) => (
                <ItemArt key={k} id={item} size={sizeFor(ctx, 64)} />
              ))}
            </div>
          ),
        };
      });
  });
  return <ChoiceEngine rounds={rounds} onDone={onDone} />;
}

export function sceneSpec(r: SceneRound, lang: keyof SceneRound["prompt"], optionCount: number, size: number): ChoiceSpec {
  const others = r.options.filter((o) => o !== r.answer).slice(0, Math.max(1, optionCount - 1));
  return {
    answer: r.answer,
    options: shuffle([r.answer, ...others]),
    prompt: r.prompt[lang],
    labels: true,
    stage: <ScenePanel scene={r.scene} size={size} />,
  };
}

export function ScenePanel({ scene, size }: { scene: string; size: number }) {
  return (
    <div
      className="grid w-full max-w-2xl place-items-center rounded-fk-lg border border-line shadow-inner"
      style={{ minHeight: size, background: "linear-gradient(180deg, var(--sky1) 0%, var(--sky2) 100%)" }}
      aria-hidden
    >
      <span className="leading-none tracking-widest" style={{ fontSize: size * 0.55 }}>
        {scene}
      </span>
    </div>
  );
}

export function Scene({ activity, onDone }: EngineProps<"scene">) {
  const ctx = usePlay();
  const [rounds] = useState(() => activity.rounds.map((r) => sceneSpec(r, ctx.uiLang, ctx.profile.optionCount, sizeFor(ctx, 200))));
  return <ChoiceEngine rounds={rounds} onDone={onDone} />;
}
