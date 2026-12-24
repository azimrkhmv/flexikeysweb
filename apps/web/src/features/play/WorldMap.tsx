"use client";

import { useEffect, useRef } from "react";
import { BareIsle } from "@/components/Island";
import { useChildIslands } from "@/components/islandsLook";
import { Mascot } from "@/components/Mascot";
import { LEVELS, LEVEL_BY_ID } from "@/content/levels";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Child, GameKind, Level } from "@/lib/types";
import { Target } from "./Target";
import { usePlay } from "./context";

const STEP = 136; // vertical distance between level nodes (px)
const NODE = 104;
const xOf = (i: number) => 50 + 30 * Math.sin(i * 0.85); // % across the map

const TONE: Record<Level["color"], string> = {
  sky: "var(--tint)",
  leaf: "var(--accentSoft)",
  sun: "var(--sunSoft)",
  lavender: "var(--tint2)",
  teal: "var(--accentSoft)",
  peach: "var(--tint2)",
};

export const KIND_EMOJI: Record<GameKind, string> = {
  find_same: "🔍", listen_pick: "👂", count: "🔢", sort: "🧺", sequence: "🔁", missing: "❓", light_path: "✨",
  path: "〰️", scene: "🌱", puzzle: "🧩", type: "⌨️", sentence: "💬", story: "📖",
  trace: "✏️", dots: "🔵", color: "🖍️", maze: "🌀", paint: "🎨",
  odd_one_out: "🧐", track_fish: "🐠", which_way: "🧭", find_cloudy: "☁️", grow_cloudy: "💧", card_pairs: "🃏", shopping_list: "🛒", n_back: "🔂", pairs_recall: "🍽️",
  switch_sort: "🗂️", opposite: "🙃", secret_rule: "🕵️", next_pattern: "🔮", balance: "⚖️", pipes: "🚰", logic_houses: "🏘️", shadow_match: "👤",
  more_less: "🟡", number_line: "📏", bazaar: "🏪", missing_number: "🔣", rhyme: "🎵", word_builder: "🔤", do_what_i_say: "🗣️",
  quick_snap: "🃏", tap_star: "🌟", fast_sort: "📥",
};

export type MapTab = "map" | "skills" | "trees";

/** The tabs of the map (games spec §9, §8.5): the world map, the skill games and the child's trees. */
export function MapTabs({ child, tab, onTab }: { child: Child; tab: MapTab; onTab: (tab: MapTab) => void }) {
  const t = useT(child.uiLang);
  return (
    <div className="mb-4 flex justify-center gap-2" role="tablist">
      {(
        [
          ["map", "🗺️", "play.map.title"],
          ["skills", "🎯", "play.nav.skills"],
          ["trees", "🌳", "play.nav.trees"],
        ] as const
      ).map(([id, icon, key]) => (
        <Target
          key={id}
          label={t(key)}
          selected={tab === id}
          onSelect={() => onTab(id)}
          className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-3xl px-2 py-1 text-center text-sm font-extrabold leading-tight shadow-soft sm:flex-none sm:flex-row sm:gap-2 sm:rounded-full sm:px-6 sm:text-lg ${tab === id ? "bg-primary-soft text-ink" : "bg-surface/80 text-muted"}`}
        >
          <span className="text-2xl" aria-hidden>
            {icon}
          </span>
          <span className="[overflow-wrap:anywhere]">{t(key)}</span>
        </Target>
      ))}
    </div>
  );
}

/** World map: 16 levels on a winding path. Locked levels are sleeping clouds, never padlocks. */
export function WorldMap({ child, onOpen, onTab }: { child: Child; onOpen: (levelId: string) => void; onTab: (tab: MapTab) => void }) {
  const db = useDb();
  const t = useT(child.uiLang);
  const { profile } = usePlay();
  const islands = useChildIslands(child);
  const focusRef = useRef<HTMLDivElement>(null);
  const states = LEVELS.map((_, i) => sel.levelState(db, child.id, i));
  const firstOpen = states.indexOf("open");
  const tasks = sel.assignmentsFor(db, child.id).filter((a) => LEVEL_BY_ID[a.levelId] && states[LEVEL_BY_ID[a.levelId].n - 1] !== "done");
  const taskLevels = [...new Set(tasks.map((a) => a.levelId))];
  const size = Math.round(NODE * profile.targetScale);
  const step = islands ? Math.max(STEP, size + 74) : STEP; // an island never covers the name above it

  useEffect(() => {
    focusRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  const pts = LEVELS.map((_, i) => [xOf(i), 70 + i * step] as const);
  const d = pts.map(([x, y], i) => (i === 0 ? `M${x} ${y}` : `C${pts[i - 1][0]} ${pts[i - 1][1] + step / 2} ${x} ${y - step / 2} ${x} ${y}`)).join(" ");
  const height = 70 + LEVELS.length * step;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="sr-only">{t("play.map.title")}</h1>
      <MapTabs child={child} tab="map" onTab={onTab} />

      {taskLevels.length > 0 && (
        <section className="mb-6 flex flex-wrap items-center gap-4 rounded-fk-lg border border-line bg-surface/90 p-4 shadow-soft">
          <Mascot mood="happy" size={72} float={false} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold text-ink">{t("play.tasks.title")}</p>
            <p className="text-muted">
              {t(`play.tasks.from.${tasks[0].kind}`)} · {t("play.tasks.count", { n: taskLevels.length })}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {taskLevels.map((id) => {
              // A task points the way but never opens a sleeping level (FR-CUR-4): tapping it gets the same
              // gentle "still sleeping" answer as the map.
              const state = states[LEVEL_BY_ID[id].n - 1];
              const asleep = state === "sleeping" || state === "plan";
              return (
                <Target
                  key={id}
                  label={LEVEL_BY_ID[id].title[child.uiLang]}
                  onSelect={() => onOpen(id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-3xl px-4 font-bold text-ink shadow-soft ${asleep ? "bg-surface-2" : "bg-sun-soft"}`}
                >
                  {asleep ? <Mascot mood="sleepy" size={44} float={false} label="" /> : <span className="text-3xl">{LEVEL_BY_ID[id].emoji}</span>}
                  <span className="text-sm">{LEVEL_BY_ID[id].title[child.uiLang]}</span>
                </Target>
              );
            })}
          </div>
        </section>
      )}

      <div className="relative" style={{ height }}>
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
          <path d={d} fill="none" stroke="var(--paperSolid)" strokeWidth="14" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity="0.9" />
          <path d={d} fill="none" stroke="var(--line)" strokeWidth="4" strokeDasharray="2 14" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {LEVELS.map((level, i) => {
          const state = states[i];
          const asleep = state === "sleeping" || state === "plan";
          const stars = sel.levelProgress(db, child.id, level.id).stars;
          return (
            <div
              key={level.id}
              ref={i === firstOpen ? focusRef : undefined}
              className="absolute flex -translate-x-1/2 flex-col items-center"
              style={{ left: `${pts[i][0]}%`, top: pts[i][1] - size / 2 }}
            >
              <Target
                label={level.title[child.uiLang]}
                onSelect={() => onOpen(level.id)}
                scanSkip={asleep}
                pulse={state === "open" && profile.hintLevel >= 2}
                className={islands ? "grid place-items-center rounded-full" : `grid place-items-center rounded-full border-4 shadow-lift transition ${asleep ? "border-surface/70 bg-surface-2" : "border-surface"}`}
                style={{ width: size, height: size, background: asleep || islands ? undefined : TONE[level.color] }}
              >
                {islands && <BareIsle className={`fk-map-isle ${asleep ? "fk-map-asleep" : ""}`} />}
                {asleep ? (
                  <Mascot mood="sleepy" size={size * 0.72} float={false} label="" className={islands ? "fk-map-pic" : ""} />
                ) : (
                  <span className={`leading-none ${islands ? "fk-map-pic" : ""} ${state === "open" ? "fk-glow" : ""}`} style={{ fontSize: size * 0.46 }}>
                    {level.emoji}
                  </span>
                )}
                {state === "done" && <span className="absolute -right-1 -top-1 grid size-9 place-items-center rounded-full bg-sun text-lg shadow-soft">⭐</span>}
                {!islands && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-surface px-2 text-xs font-extrabold text-muted shadow-soft">{level.n}</span>}
              </Target>
              <span className={`mt-3 max-w-36 rounded-full px-3 py-0.5 text-center text-sm font-extrabold ${asleep && !islands ? "text-muted" : "bg-surface/90 text-ink"} ${islands ? "relative" : ""}`}>
                {level.title[child.uiLang]}
                {stars > 0 && <span className="ml-1 text-xs text-ink">⭐{stars}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** One level: its activities as big cards. */
export function LevelView({ child, levelId, onPlay }: { child: Child; levelId: string; onPlay: (activityId: string) => void }) {
  const db = useDb();
  const t = useT(child.uiLang);
  const level = LEVEL_BY_ID[levelId];
  const islands = useChildIslands(child);
  const done = sel.levelProgress(db, child.id, levelId).completed;
  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className={`mb-6 flex items-center justify-center ${islands ? "flex-col" : "gap-3"}`}>
        <span className={`text-5xl ${islands ? "relative z-10" : ""}`}>{level.emoji}</span>
        {islands && <BareIsle className="-mt-5 w-40" />}
        <h1 className="text-3xl font-extrabold text-ink">{level.title[child.uiLang]}</h1>
      </div>
      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3">
        {level.activities.map((a) => (
          <Target
            key={a.id}
            label={t(`play.kind.${a.kind}`)}
            onSelect={() => onPlay(a.id)}
            className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-fk-lg border-4 border-surface p-4 font-extrabold text-ink shadow-soft"
            style={{ background: TONE[level.color] }}
          >
            <span className="text-5xl">{KIND_EMOJI[a.kind]}</span>
            <span className="text-lg">{t(`play.kind.${a.kind}`)}</span>
            {done.includes(a.id) && <span className="absolute right-3 top-3 text-2xl">⭐</span>}
          </Target>
        ))}
      </div>
    </div>
  );
}
