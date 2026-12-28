"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import { ItemArt } from "@/components/ItemArt";
import { LAYOUTS, tokenize } from "@/lib/keys";
import { markAccept, usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { ActionButton, answer, Frame, Listen, pick, shuffle, useActT, useClock, useHint, useLater } from "./kit";
import type { EngineProps } from "./registry";
import { bestGrid, LEAST, Room, Under, useRoom } from "./room";

// Adaptive keyboard (PRD §9.4) + the `type` activity (letter find, ghost-word build, listen & type).

export { LAYOUTS, tokenize };

/** Needed keys plus a few stable distractors, in layout order (reduced keyboard). */
export function reducedKeys(lang: Lang, needed: string[], total = 8): string[] {
  const all = LAYOUTS[lang].flat();
  const need = new Set(needed.filter((k) => all.includes(k)));
  const rest = all.filter((k) => !need.has(k));
  const want = Math.max(0, total - need.size);
  let seed = [...need].join("").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const extra = new Set<string>();
  // Steps of 7 around the other keys; on a key already taken, one step on (7 steps alone can circle back forever
  // when the number of other keys is a multiple of 7).
  while (extra.size < Math.min(want, rest.length)) {
    const k = rest[seed % rest.length];
    if (extra.has(k)) seed += 1;
    else {
      extra.add(k);
      seed += 7;
    }
  }
  return all.filter((k) => need.has(k) || extra.has(k));
}

// QWERTY physical positions → ЙЦУКЕН, so Russian works on a Latin hardware layout too.
const RU_BY_CODE: Record<string, string> = Object.fromEntries(
  [
    ["KeyQ", "й"], ["KeyW", "ц"], ["KeyE", "у"], ["KeyR", "к"], ["KeyT", "е"], ["KeyY", "н"], ["KeyU", "г"], ["KeyI", "ш"], ["KeyO", "щ"], ["KeyP", "з"], ["BracketLeft", "х"], ["BracketRight", "ъ"],
    ["KeyA", "ф"], ["KeyS", "ы"], ["KeyD", "в"], ["KeyF", "а"], ["KeyG", "п"], ["KeyH", "р"], ["KeyJ", "о"], ["KeyK", "л"], ["KeyL", "д"], ["Semicolon", "ж"], ["Quote", "э"],
    ["KeyZ", "я"], ["KeyX", "ч"], ["KeyC", "с"], ["KeyV", "м"], ["KeyB", "и"], ["KeyN", "т"], ["KeyM", "ь"], ["Comma", "б"], ["Period", "ю"], ["Backquote", "ё"],
  ],
);

/** The edge of the tray the keys lie on. */
const PAD = 12;

export function AdaptiveKeyboard({
  lang,
  needed,
  expected,
  hint,
  onKey,
  reduced: forceReduced,
  disabled,
  only,
  total,
}: {
  /** Keys on a reduced keyboard (Word Builder: the word's letters and a few more). */
  total?: number;
  /** After 4 mistakes: every other key fades and rests, so this one is left (5 Oct brief). */
  only?: string | null;
  lang: Lang;
  /** Keys the current item uses — kept in the reduced set. */
  needed: string[];
  /** Next expected key (lets the physical keyboard type "oʻ" with a plain "o"). */
  expected?: string;
  /** Key to highlight as a hint. */
  hint?: string | null;
  onKey: (key: string, info: SelectInfo) => void;
  reduced?: boolean;
  disabled?: boolean;
}) {
  const ctx = usePlay();
  const t = useActT();
  const room = useRoom();
  const p = ctx.profile;
  const [w, h] = [room.w - 2 * PAD, room.h - 2 * PAD];
  // The whole keyboard, as big as its room allows (the +0.5 key leaves room for the lower rows' offset), when its keys
  // can be 60 px or more. A phone is too small for that, and scanning it takes ~50 s per letter: then only some keys.
  const all = LAYOUTS[lang];
  const most = Math.max(...all.map((row) => row.length));
  const whole = Math.floor(Math.min(92 * p.keyScale, (w - (most - 1) * p.spacing) / (most + 0.5), (h - (all.length - 1) * p.spacing) / all.length));
  const reduced = forceReduced ?? (p.hintLevel >= 2 || ctx.access === "scan" || whole < LEAST);
  const few = reduced ? reducedKeys(lang, needed, total) : [];
  const { cols, size } = reduced ? bestGrid(few.length, w, h, 116 * p.keyScale, { gap: p.spacing }) : { cols: most, size: Math.max(LEAST, whole) };
  const rows = reduced ? Array.from({ length: Math.ceil(few.length / cols) }, (_, r) => few.slice(r * cols, (r + 1) * cols)) : all;
  // Physical key press → same debounce rule as on-screen keys (FR-KBD-3), then onKey.
  const pressRef = useRef<(k: string) => void>(null);
  useEffect(() => {
    pressRef.current = (k) => {
      const since = ctx.lastAccept.current === null ? null : performance.now() - ctx.lastAccept.current;
      if (since !== null && since < ctx.profile.debounceMs) return ctx.emit({ type: "debounced", target: k, pointerType: "keyboard" });
      markAccept(ctx);
      onKey(k, { pointerType: "keyboard" });
    };
  });

  // Physical keyboard in parallel (FR-KBD-4). Space/Enter are left to scanning and focused buttons.
  useEffect(() => {
    if (disabled) return;
    const all = LAYOUTS[lang].flat();
    const onDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
      if (document.querySelector('[aria-modal="true"]')) return; // pause menu / My Voice open over the game
      let k = e.key.toLowerCase();
      if (lang === "ru" && !/[а-яё]/.test(k)) k = RU_BY_CODE[e.code] ?? k;
      // ponytail: "o"/"g" count as "oʻ"/"gʻ" when that is the expected key — hardware keyboards have no ʻ key.
      if (lang === "uz" && expected === `${k}ʻ`) k = expected;
      if (!all.includes(k)) return;
      e.preventDefault();
      pressRef.current?.(k);
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, [lang, expected, disabled]);

  return (
    <div role="group" aria-label={t("act.keyboard")} className="fk-tray flex flex-col items-center" style={{ padding: PAD, gap: p.spacing, touchAction: "none" }}>
      {rows.map((row, r) => (
        <div key={r} className="flex justify-center" style={{ gap: p.spacing, paddingLeft: reduced ? 0 : size * r * 0.25 }}>
          {row.map((k) => {
            const isHint = hint === k;
            const rest = !!only && only !== k;
            return (
              <Target
                key={k}
                label={k}
                targetId={k}
                disabled={disabled || rest}
                scanSkip={rest}
                onSelect={(info) => onKey(k, info)}
                pulse={isHint}
                className={`fk-opt grid place-items-center font-extrabold leading-none text-ink ${isHint ? "bg-sun!" : ""} ${rest ? "opacity-25" : ""}`}
                style={{ width: size, height: size, fontSize: size * 0.46, borderRadius: size * 0.26 }}
              >
                {k}
              </Target>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- type activity
export function TypeActivity({ activity, onDone }: EngineProps<"type">) {
  const ctx = usePlay();
  const [words] = useState(() => {
    const list = activity.words[ctx.learnLang];
    return activity.mode === "letter" ? pick(list, Math.min(5, list.length)) : shuffle(list).slice(0, 4);
  });
  const [i, setI] = useState(0);
  const last = i + 1 >= words.length;
  const needed = [...new Set(words.flatMap((w) => tokenize(w, ctx.learnLang)))];
  return (
    <TypeRound
      key={i}
      word={words[i]}
      mode={activity.mode}
      needed={activity.mode === "letter" ? needed : tokenize(words[i], ctx.learnLang)}
      index={i}
      total={words.length}
      last={last}
      next={() => (last ? onDone() : setI(i + 1))}
    />
  );
}

/**
 * One word (or letter) to type. Skill games add "sentence": a short sentence heard; its spaces fill in by themselves,
 * so only letters are ever typed.
 */
export function TypeRound({
  word,
  mode,
  needed,
  index,
  total,
  last,
  next,
  picture,
  keys,
}: {
  word: string;
  mode: "letter" | "word" | "listen" | "sentence" | "build";
  needed: string[];
  index: number;
  total: number;
  last: boolean;
  next: () => void;
  /** build (Word Builder): a picture of the word, or none (the word is only heard). */
  picture?: string;
  /** build: the keys on the keyboard (the word's letters, mixed up, and a few more). */
  keys?: number;
}) {
  const ctx = usePlay();
  const t = useActT();
  const clock = useClock();
  const tokens = tokenize(word, ctx.learnLang);
  const [pos, setPos] = useState(0);
  const expected = tokens[pos];
  const hint = useHint(() => ctx.say(expected ?? word, ctx.learnLang));
  const later = useLater();
  const solved = pos >= tokens.length;
  const prompt = t(
    mode === "letter" ? "act.type.letter" : mode === "word" ? "act.type.word" : mode === "sentence" ? "act.skill.type.sentence" : mode === "build" ? (picture ? "act.skill.build" : "act.skill.build.listen") : "act.type.listen",
  );

  const onKey = (k: string, info: SelectInfo) => {
    if (solved) return;
    const correct = k === expected;
    let to = pos + 1;
    while (tokens[to] === " ") to++;
    const finished = correct && to >= tokens.length;
    answer(ctx, { type: "key", target: expected, actual: k, correct, latencyMs: clock.ms(), info, quiet: !finished });
    if (!correct) return hint.miss();
    clock.reset();
    hint.reset();
    setPos(to);
    if (finished && mode !== "letter") later(() => ctx.say(word, ctx.learnLang), 600);
  };

  const ghost = mode === "word" || (mode !== "letter" && hint.show);
  // Only heard: the word is not on the screen, so there is a button to hear it again.
  const heard = mode === "listen" || mode === "sentence" || (mode === "build" && !picture);
  const few = mode === "build" || ctx.profile.hintLevel >= 2 || ctx.access === "scan";
  return (
    <Frame
      prompt={prompt}
      speak={[[prompt, "ui"], [word, "learn"]]}
      speakKey={`r${index}`}
      done={index + (solved ? 1 : 0)}
      total={total}
      action={solved && <ActionButton label={t(last ? "act.done" : "act.next")} onSelect={next} pulse />}
      fit={[280, 170]}
      wide={!few}
    >
      <Under
        share={few ? 0.42 : 0.34}
        picture={
          mode === "letter" ? (
            <BigLetter text={word} ok={solved} />
          ) : (
            <Word tokens={tokens} pos={pos} ghost={ghost} label={word}>
              {picture ? (size) => <ItemArt id={picture} size={size} /> : heard ? () => <Listen text={word} /> : undefined}
            </Word>
          )
        }
      >
        <AdaptiveKeyboard lang={ctx.learnLang} needed={needed} expected={expected} hint={!solved && (hint.show || ctx.profile.hintLevel >= 3) ? expected : null} only={!solved && hint.fade ? expected : null} onKey={onKey} disabled={solved} reduced={few || undefined} total={keys} />
      </Under>
    </Frame>
  );
}

/** The letter to find, on its card. */
function BigLetter({ text, ok }: { text: string; ok: boolean }) {
  const { w, h } = useRoom();
  const s = Math.floor(Math.max(76, Math.min(190, w, h)));
  return (
    <span className={`fk-show grid place-items-center font-extrabold leading-none text-ink ${ok ? "fk-gap-ok" : ""}`} style={{ width: s, height: s, fontSize: s * 0.64, borderRadius: s * 0.24 }}>
      {text}
    </span>
  );
}

/** The widest letter places with which the words stand in w × h, in as many rows as they need: `[letters in each word]`. */
export function placeSize(words: number[], w: number, h: number): number {
  for (let s = 88; s > 26; s -= 2) {
    const gap = s > 50 ? 8 : 4;
    const wide = words.map((n) => n * (s + gap) - gap);
    let rows = 1;
    let x = 0;
    for (const p of wide) {
      if (x && x + s * 0.6 + p > w) {
        rows++;
        x = 0;
      }
      x += (x ? s * 0.6 : 0) + p;
    }
    if (Math.max(...wide) <= w && rows * s * 1.2 + (rows - 1) * 8 <= h) return s;
  }
  return 26;
}

/**
 * The word (or sentence) to type: a place for each letter, filled as the letters come; `ghost`: the others show faintly.
 * `children`: what stands before it, a picture of the word or the button to hear it again.
 */
function Word({ tokens, pos, ghost, label, children }: { tokens: string[]; pos: number; ghost: boolean; label: string; children?: (size: number) => ReactNode }) {
  const { w, h } = useRoom();
  // The first letter of each word, and how many it has.
  const starts = tokens.flatMap((ch, k) => (ch !== " " && (k === 0 || tokens[k - 1] === " ") ? [k] : []));
  const lengths = starts.map((k) => (tokens.indexOf(" ", k) < 0 ? tokens.length : tokens.indexOf(" ", k)) - k);
  const lead = children ? Math.floor(h < 150 ? 60 : Math.max(76, Math.min(150, h, w * 0.3))) : 0;
  // On a narrow phone a long word stands under what belongs to it, else beside it. A sentence stays beside it if it can.
  const under = lead > 0 && w < 420 && (starts.length > 1 ? placeSize(lengths, w - lead - 20, h) < 28 : Math.max(...lengths) > 3);
  const s = placeSize(lengths, w - (lead && !under ? lead + 20 : 0), under ? Math.max(48, h - lead - 12) : h);
  const gap = s > 50 ? 8 : 4;
  return (
    <div className={`flex items-center justify-center ${under ? "flex-col gap-3" : "gap-5"}`}>
      <Room value={{ w: lead * 2, h: lead }}>{children?.(lead)}</Room>
      <div className="flex flex-wrap items-center justify-center" style={{ columnGap: s * 0.6, rowGap: 8 }} aria-label={label}>
        {starts.map((from, i) => (
          <span key={from} className="flex" style={{ gap }}>
            {tokens.slice(from, from + lengths[i]).map((ch, j) => {
              const k = from + j;
              return (
                <span
                  key={k}
                  className={`fk-gap grid place-items-center font-extrabold leading-none ${k < pos ? "fk-gap-ok fk-pop text-ink!" : k === pos ? "fk-gap-now" : ""}`}
                  style={{ width: s, height: Math.round(s * 1.2), fontSize: s * (ch.length > 1 ? 0.56 : 0.72) }}
                >
                  <span className={k < pos ? "" : "opacity-45"}>{k < pos || ghost ? ch : "\u00a0"}</span>
                </span>
              );
            })}
          </span>
        ))}
      </div>
    </div>
  );
}
