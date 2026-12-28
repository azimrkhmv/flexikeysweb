"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { Hand, Minus, Play, Plus, RotateCcw, Sparkles } from "lucide-react";
import { Fluff } from "@/components/CloudySoft";
import { AreaIsle } from "@/components/Island";
import { Num } from "@/components/Num";
import { buttonClass, Chip, useErrorText } from "@/components/ui";
import { SKILL_GAMES } from "@/content/skillGames";
import { api, sel, useDb } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import { AREA_GAMES } from "@/lib/mix";
import { branchesOf, GAME_LEVELS, levelCap, levelTheta, stepFor, type Area, type AreaProgress } from "@/lib/skill";
import { useCloudyMoves } from "./cloudyStore";
import { GameIcon } from "./gameIcons";
import { levelSender } from "./levelSender";

// B239 (28 Dec 2026): how hard the games of each area are, 1 to 10. Ten stones climb into the clouds and the area's own
// island floats over the one of now; − and + move it. FlexiKeys sets the level by itself after every game; an adult only
// corrects it. For parents and therapists: the child never sees a number (product rule 1). Not a mark, so no "4 / 10".

/** Where stone `level` lies in the picture: % from the left, px from the top. A soft S up into the clouds. */
const spot = (level: number) => {
  const t = (level - 1) / (GAME_LEVELS - 1);
  return { x: 15 + 70 * t, y: 186 - 74 * (0.4 * t + 0.6 * t * t * (3 - 2 * t)) };
};
const LEVELS = Array.from({ length: GAME_LEVELS }, (_, i) => i + 1);

/** What a game of this level asks of the child: the same game of the day's mix at every level, so the levels can be compared. */
function example(area: Area, level: number) {
  const first = (AREA_GAMES as Partial<Record<Area, readonly string[]>>)[area]?.[0];
  const game = SKILL_GAMES.find((g) => (first ? g.kind === first : g.area === area)); // Speed is in no mix
  const { tier, step } = stepFor(levelTheta(level));
  const at = game?.steps.find((s) => s.tier === tier && s.step === step);
  return game && at ? { kind: game.kind, can: at.can_do, n: (tier - 1) * 3 + step } : null;
}

function Climb({ area, level, cap, full, moved }: { area: Area; level: number; cap: number; full: number | null; moved: boolean }) {
  const now = spot(level);
  const first = spot(1);
  return (
    <div className="fk-climb-sky" aria-hidden>
      <Fluff kind="low" className="absolute left-[7%] top-4 w-12 opacity-80" />
      <Fluff kind="puff" className="absolute right-[3%] top-3 w-20" />
      {LEVELS.map((n) => {
        const { x, y } = spot(n);
        return (
          <span key={n} className="fk-climb-stone" data-at={n < level ? "done" : n === level ? "now" : "next"} style={{ left: `${x}%`, top: y }}>
            {n}
          </span>
        );
      })}
      {cap < GAME_LEVELS && (
        // Free: the stones above the third are still in the clouds.
        <>
          <Fluff className="absolute left-[33%] top-[126px] w-[48%]" />
          <Fluff className="absolute left-[58%] top-[92px] w-[50%]" />
          <span className="absolute left-[66%] top-[136px] inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-surface px-3 py-1 text-xs font-extrabold text-ink">
            <Sparkles className="size-3.5 text-primary" /> Pro
          </span>
        </>
      )}
      <span className="fk-climb-isle" style={{ "--x": now.x, "--y": now.y, "--x0": first.x, "--y0": first.y } as CSSProperties}>
        <span key={level} className={moved ? "fk-climb-hop" : undefined}>
          <AreaIsle area={area} n={full} />
        </span>
      </span>
    </div>
  );
}

function AreaLevel({ childId, a, cap, therapist, tile }: { childId: string; a: AreaProgress; cap: number; therapist: boolean; tile: number }) {
  const t = useT();
  const [lang] = useLang();
  const errText = useErrorText();
  // What was pressed and is not saved yet: shown at once. null: back to automatic. undefined: nothing.
  const [draft, setDraft] = useState<number | null>();
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [sender] = useState(() =>
    levelSender(
      (level) => api.setGameLevel(childId, a.area, level, therapist),
      (e) => {
        setDraft(undefined);
        setError(e ?? null);
      },
    ),
  );
  useEffect(() => sender.flush, [sender]);

  const me = therapist ? "therapist" : "parent";
  const level = draft === undefined ? a.gameLevel : (draft ?? a.foundLevel);
  const setBy = draft === undefined ? a.setBy : draft === null ? null : me;
  const locked = !therapist && a.setBy === "therapist"; // product rule 4
  const to = (next: number | null) => {
    setError(null);
    setMoved(true);
    setDraft(next);
    sender.press(next);
  };

  const name = t(`skill.area.${a.area}`);
  const id = `level-${a.area}`;
  const Name = therapist ? "h3" : "h2";
  const game = example(a.area, level);
  return (
    <li className="fk-card fk-climb" data-area={a.area}>
      <Climb area={a.area} level={level} cap={cap} full={branchesOf(a.best)} moved={moved} />
      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Name id={id} className="text-xl font-extrabold text-ink">
            {name}
          </Name>
          <Chip tone={setBy ? "sun" : "leaf"}>
            {setBy ? <Hand className="size-3.5" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
            {t(setBy === null ? "levels.auto" : setBy === "therapist" ? "levels.byTherapist" : therapist ? "levels.byParent" : "levels.byHand")}
          </Chip>
        </div>

        <div role="group" aria-labelledby={id} className="flex items-start justify-between gap-2">
          <button type="button" className="fk-climb-step" disabled={locked || level <= 1} aria-label={`${t("levels.easier")}: ${name}`} onClick={() => to(level - 1)}>
            <span className="fk-btn-2">
              <Minus className="size-6" aria-hidden />
            </span>
            {t("levels.easier")}
          </button>
          <p role="status" className="pt-0.5 text-center">
            <span className="block text-sm font-bold text-muted">{t("progress.level")}</span>
            <span className="block text-4xl font-extrabold leading-tight text-ink" data-level={level}>
              <Num value={level} />
            </span>
          </p>
          <button type="button" className="fk-climb-step" disabled={locked || level >= cap} aria-label={`${t("levels.harder")}: ${name}`} onClick={() => to(level + 1)}>
            <span className="fk-btn-2">
              <Plus className="size-6" aria-hidden />
            </span>
            {t("levels.harder")}
          </button>
        </div>

        {game && (
          <div className="flex items-center gap-3 rounded-3xl bg-surface-2 p-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl" style={{ background: `var(--tile${(tile % 4) + 1})` }} aria-hidden>
              <GameIcon kind={game.kind} size={34} />
            </span>
            <p className="min-w-0 flex-1 text-sm text-muted">
              <span className="block font-bold text-ink">{t(`game.${game.kind}`)}</span>
              {game.can?.[lang]}
            </p>
            {!therapist && (
              <Link
                href={`/demo/games?game=${game.kind}&step=${game.n}&from=levels`}
                aria-label={`${t("parent.games.try")}: ${t(`game.${game.kind}`)}`}
                title={t("parent.games.try")}
                className={buttonClass("soft", "md", "size-11 shrink-0 !px-0")}
              >
                <Play className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        )}

        {setBy === null && a.level === null && <p className="text-sm text-muted">{t("levels.guess")}</p>}
        {locked && <p className="text-sm text-muted">{t("levels.locked")}</p>}
        {setBy !== null && !locked && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 basis-40 text-sm text-muted">{t("levels.found", { n: a.foundLevel })}</p>
            <button type="button" className={buttonClass("outline", "sm")} aria-label={`${t("levels.back")}: ${name}`} onClick={() => to(null)}>
              <RotateCcw className="size-4" aria-hidden /> {t("levels.back")}
            </button>
          </div>
        )}
        {error !== null && (
          <p role="alert" className="text-sm font-semibold text-primary">
            {errText(error)}
          </p>
        )}
      </div>
    </li>
  );
}

/** Every shown area of a child with its game level (Speed only while it is open). */
export function LevelBoard({ childId, therapist = false }: { childId: string; therapist?: boolean }) {
  const db = useDb();
  const moves = useCloudyMoves();
  const cap = levelCap(4, sel.isPro(db, childId));
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-still={moves ? undefined : ""}>
      {sel.skillProgress(db, childId, therapist).map((a, i) => (
        <AreaLevel key={a.area} childId={childId} a={a} cap={cap} therapist={therapist} tile={i} />
      ))}
    </ul>
  );
}
