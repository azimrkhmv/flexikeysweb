"use client";

import { useEffect, useState } from "react";
import { useAntics } from "@/components/antics";
import { BareIsle, Star } from "@/components/Island";
import { useChildIslands } from "@/components/islandsLook";
import { Mascot } from "@/components/Mascot";
import { SkyPath, type Stop } from "@/components/SkyPath";
import { LEVELS, LEVEL_BY_ID } from "@/content/levels";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Child, GameKind, Level } from "@/lib/types";
import { Target } from "./Target";
import { usePlay } from "./context";

const STEP = 136; // vertical distance between level nodes (px)
const NODE = 104;
/** How far under a node's top its island's ground lies (.fk-map-isle), as a part of the node's size. */
const GROUND = 0.74;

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

/** What this device last showed as the level of now, so Cloudy hops on once when it has moved (this browser only). */
const nowKey = (childId: string) => `fk_map_${childId}`;

/**
 * World map: 16 levels on a path that climbs (B238). Finished levels lie below with their star, Cloudy stands on the
 * level of now, and the sleeping ones wait above in the clouds, never behind padlocks.
 */
export function WorldMap({ child, onOpen, onTab, hat, tint }: { child: Child; onOpen: (levelId: string) => void; onTab: (tab: MapTab) => void; hat?: string; tint?: string }) {
  const db = useDb();
  const t = useT(child.uiLang);
  const { profile, support } = usePlay();
  const islands = useChildIslands(child);
  const trick = useAntics(islands && !support?.calm);
  const states = LEVELS.map((_, i) => sel.levelState(db, child.id, i));
  const firstOpen = states.indexOf("open");
  const now = firstOpen < 0 ? Math.max(0, states.lastIndexOf("done")) : firstOpen;
  const tasks = sel.assignmentsFor(db, child.id).filter((a) => LEVEL_BY_ID[a.levelId] && states[LEVEL_BY_ID[a.levelId].n - 1] !== "done");
  const taskLevels = [...new Set(tasks.map((a) => a.levelId))];
  const size = Math.round(NODE * profile.targetScale);
  const step = islands ? Math.max(STEP, size + 74) : STEP; // an island never covers the name above it
  const rise = Math.round(size * (islands ? GROUND : 0.5));

  const [from] = useState(() => {
    try {
      const seen = Number(localStorage.getItem(nowKey(child.id)) ?? NaN);
      return seen >= 0 && seen < now ? seen : undefined;
    } catch {
      return undefined;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(nowKey(child.id), String(now));
    } catch {
      /* blocked storage: he is simply there */
    }
  }, [child.id, now]);

  const stops: Stop[] = LEVELS.map((level, i) => {
    const state = states[i];
    const asleep = state === "sleeping" || state === "plan";
    const stars = sel.levelProgress(db, child.id, level.id).stars;
    const here = islands && i === now;
    return {
      key: level.id,
      far: asleep && islands,
      node: (
        <div className="flex flex-col items-center">
          <Target
            label={level.title[child.uiLang]}
            onSelect={() => onOpen(level.id)}
            scanSkip={asleep}
            pulse={state === "open" && profile.hintLevel >= 2}
            className={islands ? "grid place-items-center rounded-full" : `grid place-items-center rounded-full border-4 shadow-lift transition ${asleep ? "border-surface/70 bg-surface-2" : "border-surface"}`}
            style={{ width: size, height: size, background: asleep || islands ? undefined : TONE[level.color] }}
          >
            {here && <span className="fk-path-light" style={{ top: -size * 0.3 }} />}
            {islands && <BareIsle className={`fk-map-isle ${asleep ? "fk-map-asleep" : ""}`} />}
            {asleep && !islands ? (
              <Mascot mood="sleepy" size={size * 0.72} float={false} label="" />
            ) : (
              <span
                className={`leading-none ${islands ? "fk-map-pic" : ""} ${here ? "fk-map-side" : ""} ${asleep ? "fk-map-dream" : ""} ${state === "open" && !here ? "fk-glow" : ""}`}
                style={{ fontSize: size * (here ? 0.42 : 0.46) }}
              >
                {level.emoji}
              </span>
            )}
            {state === "done" && (
              <span className="absolute -right-2 -top-2">
                <Star size={size * 0.38} className={i === from ? "fk-path-star" : ""} />
              </span>
            )}
            {!islands && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-surface px-2 text-xs font-extrabold text-muted shadow-soft">{level.n}</span>}
          </Target>
          <span className={`relative z-[2] mt-3 max-w-36 rounded-full px-3 py-0.5 text-center text-sm font-extrabold ${asleep && !islands ? "fk-on-screen text-muted" : "bg-surface/90 text-ink"}`}>
            {level.title[child.uiLang]}
            {stars > 0 && <span className="ml-1 text-xs text-ink">⭐{stars}</span>}
          </span>
        </div>
      ),
    };
  });

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="sr-only">{t("play.map.title")}</h1>
      <MapTabs child={child} tab="map" onTab={onTab} />

      {taskLevels.length > 0 && (
        <section className="mb-6 flex flex-wrap items-center gap-4 rounded-fk-lg border border-line bg-surface/90 p-4 shadow-soft">
          <Mascot mood="calm" size={72} float={false} label="" />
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

      <SkyPath
        className="fk-map"
        stops={stops}
        at={now}
        from={from}
        step={step}
        rise={rise}
        foot={size * 0.8 + 40}
        swing={27}
        plain={!islands}
        scroll
        him={
          <span className="absolute" style={{ left: -size * 0.74, bottom: -size * 0.08 }}>
            <Mascot face={trick.face} act={trick.act} size={size * 0.86} hat={hat} tint={tint} float={false} label="" />
          </span>
        }
      />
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
        <h1 className="fk-on-screen text-3xl font-extrabold text-ink">{level.title[child.uiLang]}</h1>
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
