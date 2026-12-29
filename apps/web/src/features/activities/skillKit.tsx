"use client";

import { useState, type ReactNode } from "react";
import { ItemArt } from "@/components/ItemArt";
import type { RoundOf, SkillKind } from "@/lib/games";
import { glyph, glyphId, type GlyphColor, type GlyphShape } from "@/lib/games/glyph";
import { CATEGORY_ICON, type Category } from "@/lib/games/pools";
import { usePlay } from "@/features/play/context";
import { Target, type SelectInfo } from "@/features/play/Target";
import { useActT } from "./kit";
import { bestGrid, Cards, useRoom } from "./room";
import { Basket, BASKET, InBasket } from "./things";

// Shared parts of the skill-game players (skill.tsx, skillAttention.tsx, skillMemory.tsx, skillSpeed.tsx).

export type PlayerProps<K extends SkillKind> = {
  rounds: RoundOf<K>[];
  onDone: () => void;
  /** The step played: Speed games take their time window from it (games spec §7.2). */
  at?: { tier: number; step: number };
};

/** Rounds one after another; `render` gets the round, its index and what to do next. */
export function Series<R>({ rounds, onDone, render }: { rounds: R[]; onDone: () => void; render: (r: R, index: number, next: () => void, last: boolean) => ReactNode }) {
  const [i, setI] = useState(0);
  const last = i + 1 >= rounds.length;
  return <>{render(rounds[i], i, () => (last ? onDone() : setI(i + 1)), last)}</>;
}

/** The two answers of a yes-or-no game (`id`: "yes" or "no"): a hand and its word. */
export function YesNo({ id, size }: { id: string; size: number }) {
  const t = useActT();
  return (
    <span className="flex flex-col items-center font-extrabold leading-none text-ink" style={{ gap: size * 0.08, fontSize: Math.max(18, size * 0.17) }}>
      <span className="leading-none" style={{ fontSize: size * 0.42 }} aria-hidden>
        {id === "yes" ? "👍" : "✋"}
      </span>
      {t(`act.skill.${id}`)}
    </span>
  );
}

/** What a basket is for: its name, and the small picture beside it. */
export type BasketFor = { name: string; icon: (size: number) => ReactNode };
type T = ReturnType<typeof useActT>;
/** The basket of a skill game's sort box: "cat:fruits", "color:red", "shape:star" or "glyph:red:star" (Sort, Fast Sort). */
export const skillBasket = (group: string, t: T): BasketFor => ({ name: boxName(group, t), icon: (size) => <BoxIcon group={group} size={size} /> });
function boxName(group: string, t: T): string {
  const [by, a, b] = group.split(":");
  if (by === "cat") return t(`skill.cat.${a}`);
  if (by === "color") return t(`skill.color.${a}`);
  if (by === "shape") return t(`skill.shape.${a}`);
  return t("skill.glyph", { color: t(`skill.color.${a}`), shape: t(`skill.shape.${b}`) });
}
function BoxIcon({ group, size }: { group: string; size: number }) {
  const [by, a, b] = group.split(":");
  if (by === "cat") return <span className="shrink-0 leading-none" style={{ fontSize: size * 0.86 }} aria-hidden>{CATEGORY_ICON[a as Category]}</span>;
  const g = by === "color" ? glyph({ shape: "circle", color: a as GlyphColor }) : by === "shape" ? glyph({ shape: a as GlyphShape, color: "shadow" }) : glyph({ shape: b as GlyphShape, color: a as GlyphColor });
  return <ItemArt id={glyphId(g)} size={size} />;
}

/** The picture on the sign of a basket `size` px wide. */
const signIcon = (size: number) => Math.max(24, Math.min(40, size * 0.15));
/** The letters in the longer row of a name that stands in two, as even as its words allow (one word: all of them). */
const inTwo = (name: string) => {
  const words = name.split(" ");
  return Math.min(...words.map((_, k) => Math.max(words.slice(0, k).join(" ").length, words.slice(k).join(" ").length)));
};
/**
 * Where baskets have their names, and how big the letters are: on the sign on the front, beside its picture; on a small
 * basket, or when a name is too long for the sign, under it (`foot` px high), a long one in two rows. `wide`: how wide
 * the baskets are with that foot.
 */
export function basketNames(names: string[], wide: (foot: number) => number) {
  const [all, half] = [(n: string) => n.length, inTwo].map((letters) => Math.max(...names.map(letters)) * 0.62); // the width of a row for each px of its letters
  const size = wide(0);
  const sign = Math.min(22, Math.max(14, size * 0.085), (size * 0.82 - 30 - signIcon(size)) / half);
  if (size >= 150 && sign >= 14) return { foot: 0, text: sign };
  const under = (foot: number, row: number) => ({ foot, text: Math.max(11, Math.min(14, (wide(foot) + 6) / row)) });
  const one = under(24, all);
  return one.text >= 13 || half === all ? one : under(34, half);
}

/**
 * The baskets things are sorted into, as big as the room allows; a press on one puts the thing in it. `inside`: what
 * lies in each. `right`: the basket to point at (the hint); `only`: the others fade and rest.
 */
export function Baskets({ baskets, inside, onDrop, disabled, right, only }: { baskets: BasketFor[]; inside: (k: number) => string[]; onDrop: (k: number, info: SelectInfo) => void; disabled?: boolean; right?: number; only?: number }) {
  const ctx = usePlay();
  const { w, h } = useRoom();
  const max = Math.round(330 * ctx.profile.targetScale);
  const grid = { ratio: BASKET, gap: 12 + ctx.profile.spacing, near: 0.95 };
  const names = baskets.map((b) => b.name);
  const { foot, text } = basketNames(names, (under) => bestGrid(names.length, w, h, max, { ...grid, foot: under }).size);
  return (
    <Cards ids={names} max={max} foot={foot} {...grid}>
      {(name, size, k) => {
        const rest = only !== undefined && only !== k;
        return (
          <Target
            label={name}
            onSelect={(info) => onDrop(k, info)}
            pulse={right === k}
            disabled={disabled || rest}
            scanSkip={rest}
            className={`fk-basket ${rest ? "opacity-25" : "disabled:opacity-100"}`}
            style={{ width: size, height: Math.round(size * BASKET) + foot }}
          >
            <Basket size={size} icon={baskets[k].icon(foot ? size * 0.24 : signIcon(size))} name={foot ? "" : name} text={text}>
              <InBasket ids={inside(k)} size={size} />
            </Basket>
            {foot > 0 && (
              <span className="-mx-[3px] grid place-items-center text-balance text-center font-extrabold leading-[1.1] text-ink" style={{ height: foot, fontSize: text }} aria-hidden>
                {name}
              </span>
            )}
          </Target>
        );
      }}
    </Cards>
  );
}
