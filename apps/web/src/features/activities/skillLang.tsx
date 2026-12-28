"use client";

import { useState } from "react";
import { VOCAB } from "@/content/vocab";
import { SAY_TEXTS, showMe, showShape, type SAY_SHAPES } from "@/content/sayTexts";
import { usePlay } from "@/features/play/context";
import { parseGlyph } from "@/lib/games/glyph";
import { wordOf } from "@/lib/games/pools";
import { tokenize } from "@/lib/keys";
import { ChoiceEngine, PromptCard, type ChoiceSpec } from "./choice";
import { TypeRound } from "./keyboard";
import { useActT } from "./kit";
import { useRoom } from "./room";
import { Series, type PlayerProps } from "./skillKit";

// Players of the new Language games (games spec 8 Nov 2026, §6.6). Words, sentences and texts are in the language the
// child is learning; the instructions around them are in the screen language.

const TEXT_BY_ID = Object.fromEntries(SAY_TEXTS.map((x) => [x.id, x]));

// ---------------------------------------------------------------- rhyme
export function RhymePlayer({ rounds, onDone }: PlayerProps<"rhyme">) {
  const ctx = usePlay();
  const t = useActT();
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => {
      const word = wordOf(r.prompt, ctx.learnLang) ?? "";
      const prompt = r.mode === "drop" ? t("act.skill.rhyme.drop", { word, sound: r.sound! }) : t("act.skill.rhyme", { word });
      return {
        answer: r.answer,
        options: r.options,
        prompt,
        speak: [
          [prompt, "ui"],
          [word, "learn"],
        ],
        stage: <PromptCard id={r.prompt} />,
      };
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}

// ---------------------------------------------------------------- word_builder
export function WordBuilderPlayer({ rounds, onDone }: PlayerProps<"word_builder">) {
  const ctx = usePlay();
  return (
    <Series
      rounds={rounds}
      onDone={onDone}
      render={(r, i, next, last) => {
        const word = VOCAB[r.item].word[ctx.learnLang];
        return <TypeRound key={i} word={word} mode="build" needed={tokenize(word, ctx.learnLang)} picture={r.picture ? r.item : undefined} keys={r.keys} index={i} total={rounds.length} last={last} next={next} />;
      }}
    />
  );
}

// ---------------------------------------------------------------- do_what_i_say
/** A short text on a sheet of paper, in letters as big as its place allows. */
function ReadText({ text, lang, label }: { text: string; lang: string; label: string }) {
  const { w, h } = useRoom();
  const wide = Math.min(w, 700) - 56;
  const size = Math.max(18, Math.min(34, Math.sqrt((wide * Math.max(90, h - 38) * 0.7) / (text.length * 0.78))));
  return (
    <div className="fk-paper px-7 pb-3 pt-5" aria-label={label}>
      <p className="text-pretty font-bold text-ink" style={{ maxWidth: wide, fontSize: size, lineHeight: 1.4 }} lang={lang}>
        {text}
      </p>
    </div>
  );
}

export function DoWhatISayPlayer({ rounds, onDone }: PlayerProps<"do_what_i_say">) {
  const ctx = usePlay();
  const t = useActT();
  const lang = ctx.learnLang;
  const [specs] = useState(() =>
    rounds.map((r): ChoiceSpec => {
      if (r.mode === "text") {
        const x = TEXT_BY_ID[r.text!];
        const question = x.question[lang];
        return {
          answer: r.answer,
          options: r.options,
          prompt: question,
          // Summit's last step: the child reads the text; only the question is said.
          speak: r.read ? [[question, "learn"]] : [[x.text[lang], "learn"], [question, "learn"]],
          share: 0.5,
          least: 150,
          stage: <ReadText text={x.text[lang]} lang={lang} label={t("act.skill.say.read")} />,
        };
      }
      let line: string;
      if (r.mode === "where") line = showMe(VOCAB[r.answer].word[lang], lang);
      else {
        const g = parseGlyph(r.answer);
        line = showShape(g.shape as keyof typeof SAY_SHAPES, g.color, r.mode === "size" ? (g.size === 2 ? "big" : "small") : null, lang);
      }
      return { answer: r.answer, options: r.options, prompt: line, speak: [[line, "learn"]] };
    }),
  );
  return <ChoiceEngine rounds={specs} onDone={onDone} />;
}
