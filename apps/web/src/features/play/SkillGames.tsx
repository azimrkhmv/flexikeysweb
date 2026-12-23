"use client";

import { Cloudy } from "@/components/Cloudy";
import { AreaIsle } from "@/components/Island";
import { useChildIslands } from "@/components/islandsLook";
import { CLOUDY_KINDS, SKILL_GAMES, type SkillGame } from "@/content/skillGames";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { branchesOf, FREE_TIER, needsMet, SHOWN_AREAS, withSpeed, type Area } from "@/lib/skill";
import type { Child } from "@/lib/types";
import { Target } from "./Target";
import { KIND_EMOJI, MapTabs, type MapTab } from "./WorldMap";

/** The four tiers as the child sees them: a picture and a name, never a number (rule 1). */
export const TIER_ICON = ["", "🌰", "🌱", "🌳", "⛰️"] as const;
const TIER_TONE = ["", "var(--sunSoft)", "var(--accentSoft)", "var(--tint)", "var(--tint2)"];
export const AREA_ICON: Partial<Record<Area, string>> = { attention: "👀", memory: "🧠", flexibility: "🔀", reasoning: "💡", literacy: "🔤", numeracy: "🔢", speed: "⚡" };

/** A tier the child may play now: open by success in its area (games spec §3.2), and above Seed only with Pro. */
export function tierOpen(top: number, tier: number, pro: boolean) {
  return tier <= top && (pro || tier <= FREE_TIER);
}
/** ... and the game has a step there the child may play (a step can also need another area's tier, spec §6.3). */
export const gameTierOpen = (g: SkillGame, tops: Record<Area, number>, tier: number, pro: boolean) =>
  tierOpen(tops[g.area], tier, pro) && g.steps.some((s) => s.tier === tier && needsMet(s.needs, tops));

/**
 * The "Skill games" tab (games spec §9): one card per area with its games, each game with its four tiers. A tier that
 * is not open yet, or needs Pro, is a sleeping cloud — the same soft lock as the world map; no red, no "failed".
 */
export function SkillGames({ child, onPlay, onTab }: { child: Child; onPlay: (game: SkillGame, tier: number, open: boolean) => void; onTab: (tab: MapTab) => void }) {
  const db = useDb();
  const t = useT(child.uiLang);
  const tops = sel.tiers(db, child.id);
  const pro = sel.isPro(db, child.id);
  const islands = useChildIslands(child);
  const best = new Map(sel.skillProgress(db, child.id).map((p) => [p.area, branchesOf(p.best)]));
  // Speed only for a child it is open for (games spec §7.1): closed, it is not here at all.
  const games = withSpeed(SKILL_GAMES, sel.speedOpen(db, child.id));
  const areas = SHOWN_AREAS.filter((a) => games.some((g) => g.area === a));
  return (
    <div className="mx-auto w-full max-w-4xl">
      <h1 className="sr-only">{t("play.nav.skills")}</h1>
      <MapTabs child={child} tab="skills" onTab={onTab} />
      <div className="flex flex-col gap-4">
        {areas.map((area) => (
          <section key={area} className={islands ? "fk-area" : "rounded-fk-lg border-4 border-surface bg-surface/90 p-2 shadow-soft sm:p-4"}>
            {islands && <AreaIsle area={area} n={best.get(area) ?? null} className="fk-area-isle" />}
            <h2 className={islands ? "fk-area-name" : "mb-3 flex items-center gap-2 text-xl font-extrabold text-ink"}>
              {!islands && <span aria-hidden>{AREA_ICON[area]}</span>} {t(`skill.area.${area}`)}
            </h2>
            <div className="flex flex-col gap-3">
              {games.filter((g) => g.area === area).map((g) => {
                const big = CLOUDY_KINDS.includes(g.kind); // the Cloudy games: first in the list and larger (spec §6)
                return (
                <div key={g.id} className={`flex min-w-0 flex-col gap-2 rounded-3xl p-2 sm:flex-row sm:items-center ${big ? "border-4 border-surface bg-sun-soft py-3" : "bg-surface-2/60"}`}>
                  <p className="flex min-w-0 items-center gap-2 px-1 font-extrabold text-ink sm:w-36 sm:flex-col sm:text-center">
                    {big ? (
                      <Cloudy size={64} />
                    ) : (
                      <span className="text-3xl" aria-hidden>
                        {KIND_EMOJI[g.kind]}
                      </span>
                    )}
                    <span className={big ? "text-base leading-tight" : "text-sm leading-tight"}>{t(`skill.game.${g.kind}`)}</span>
                  </p>
                  <div className="flex flex-1 flex-wrap gap-1.5 sm:gap-2">
                    {[1, 2, 3, 4].map((tier) => {
                      const open = gameTierOpen(g, tops, tier, pro);
                      const name = t(`skill.tier.${tier}`);
                      return (
                        <Target
                          key={tier}
                          label={open ? `${t(`skill.game.${g.kind}`)}, ${name}` : `${name}. ${t("play.skills.sleeping")}`}
                          onSelect={() => onPlay(g, tier, open)}
                          scanSkip={!open}
                          className={`flex flex-1 basis-[76px] flex-col ${big ? "min-h-24" : ""} items-center justify-center gap-0.5 rounded-2xl border-2 px-1 font-bold shadow-soft ${open ? "border-surface text-ink" : "border-surface/70 bg-surface-2 text-muted"}`}
                          style={{ background: open ? TIER_TONE[tier] : undefined }}
                        >
                          <span className="text-2xl leading-none" aria-hidden>
                            {open ? TIER_ICON[tier] : "☁️"}
                          </span>
                          <span className="max-w-full truncate text-xs">{name}</span>
                        </Target>
                      );
                    })}
                  </div>
                </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
