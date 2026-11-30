"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight, Play } from "lucide-react";
import { Card, Chip, LinkButton } from "@/components/ui";
import { sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { fmtPlanDay } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import type { Child, Roadmap } from "@/lib/types";
import { GameIcon } from "./gameIcons";

/**
 * B140 (Update 5 spec 5): the plan in the new look. Tiles for one day's games and exercises (a picture on a
 * `--tileN` colour, the kind in small capitals, the name, the time), today's card with its tiles, and the small card
 * of every other day (a calendar icon, the date, "3 games · 1 exercise", an arrow; the whole card is the link).
 * No scores, no percentages (rule 1).
 */

type Day = Roadmap["days"][number];

/** Minutes of one day: the plan gives the exercises as much time as the games (as the day page says). */
export function dayMinutes(d: Day) {
  const games = d.games.reduce((s, g) => s + g.minutes, 0);
  return { total: games + (d.exercises.length ? games : 0), perExercise: d.exercises.length ? Math.max(1, Math.round(games / d.exercises.length)) : 0 };
}

/** "3 games · 1 exercise" (plural forms by Intl.PluralRules; the keys are Cloudy's bubble's). */
export function useDayCount() {
  const t = useT();
  const [lang] = useLang();
  const rules = new Intl.PluralRules(lang);
  const one = (what: "g" | "e", n: number) => {
    const cat = rules.select(n);
    return t(`cloudy.say.${what}.${["one", "few", "many"].includes(cat) ? cat : "other"}`, { n });
  };
  return (d: Day) => [one("g", d.games.length), d.exercises.length ? one("e", d.exercises.length) : ""].filter(Boolean).join(" · ");
}

/** The picture area of a tile: a game's picture, or a white play circle with the primary triangle (an exercise). */
export function TilePicture({ game, n, big }: { game?: string; n: number; big?: boolean }) {
  return (
    <span className={`fk-tile-pic ${big ? "big" : ""}`} style={{ background: `var(--tile${(n % 4) + 1})` }} aria-hidden>
      {game ? (
        <GameIcon kind={game} size={big ? 64 : 48} />
      ) : (
        <span className="fk-play-circle">
          <Play className="size-5 fill-current text-primary" />
        </span>
      )}
    </span>
  );
}

/** One tile: picture, "GAME" / "VIDEO EXERCISE", the name and the time. A link to the item on its day page. */
export function PlanTile({ href, game, title, minutes, n, plan }: { href: string; game?: string; title: string; minutes: number; n: number; plan: "game" | "exercise" }) {
  const t = useT();
  return (
    <li className="min-w-0">
      <Link href={href} className="fk-tile group" data-plan={plan}>
        <TilePicture game={game} n={n} />
        <span className="fk-tile-kind">{t(game ? "plan.tile.game" : "plan.tile.video")}</span>
        <span className="block break-words font-extrabold leading-snug text-ink">{title}</span>
        <span className="block text-sm text-muted">{t("plan.minutes", { n: minutes })}</span>
      </Link>
    </li>
  );
}

/** The tiles of one day, in the day page's order (exercises first, then games); each opens its item there. */
export function DayTiles({ child, day, date, d }: { child: Child; day: number; date: string; d: Day }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const { perExercise } = dayMinutes(d);
  const base = `/parent/plan/${child.id}/${date}`;
  let n = 0;
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-day-tiles={day}>
      {d.exercises.map((e) => {
        const v = sel.video(db, e.videoId);
        return <PlanTile key={e.videoId} plan="exercise" href={`${base}#ex-${e.videoId}`} title={v?.title[lang] ?? e.videoId} minutes={perExercise} n={n++} />;
      })}
      {d.games.map((g, i) => (
        <PlanTile key={`g${i}`} plan="game" href={`${base}#game-${i}`} game={g.kind} title={t(`game.${g.kind}`)} minutes={g.minutes} n={n++} />
      ))}
    </ul>
  );
}

/** Today's card: the date and the "Today" chip, "Start the day", and today's tiles. Nothing on a paused day, a
 * day past Free's first week, or before / after the plan (the Today screen says why). */
export function TodayCard({ child, plan }: { child: Child; plan: Roadmap }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const today = localDate();
  const on = sel.planDayOn(db, child.id, today);
  const free = sel.freeDays(db, child.id);
  if (typeof on !== "number" || !plan.days[on] || (free !== null && on >= free)) return null;
  const d = plan.days[on];
  return (
    <Card as="article" className="fk-today space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-ink">
          {fmtPlanDay(today, lang)} <Chip tone="teal" className="fk-chip-today">{t("plan.today")}</Chip>
        </p>
        <LinkButton href={`/parent/plan/${child.id}/${today}`}>{t("day.start")}</LinkButton>
      </div>
      <DayTiles child={child} day={on} date={today} d={d} />
    </Card>
  );
}

/** Another day: a calendar icon on a tile colour, the date, "3 games · 1 exercise", and an arrow. One link. */
export function DayCard({ childId, date, d, n, today }: { childId: string; date: string; d: Day; n: number; today: boolean }) {
  const [lang] = useLang();
  const t = useT();
  const count = useDayCount();
  return (
    <li className={`fk-card min-w-0 ${today ? "fk-today ring-2 ring-primary" : ""}`} data-plan-day={date} data-exercises={d.exercises.length} data-games={d.games.length}>
      <Link href={`/parent/plan/${childId}/${date}`} className="flex items-center gap-3 rounded-[inherit] p-3 outline-offset-2 hover:bg-surface-2/60 focus-visible:outline-2 focus-visible:outline-primary">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-ink" style={{ background: `var(--tile${(n % 4) + 1})` }} aria-hidden>
          <CalendarDays className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span data-plan="date" className="flex flex-wrap items-center gap-2 font-extrabold text-ink">
            {fmtPlanDay(date, lang)} {today && <Chip tone="teal" className="fk-chip-today">{t("plan.today")}</Chip>}
          </span>
          <span className="block text-sm text-muted">{count(d)}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
}
