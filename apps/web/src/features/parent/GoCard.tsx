"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { CloudySoft, Fluff } from "@/components/CloudySoft";
import { IslandCloudy } from "@/components/IslandCloudy";
import { sel, useDb, type DB } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { useLang, useT } from "@/lib/i18n";
import type { Child } from "@/lib/types";
import { CheckedBySpecialist, isChecked } from "./Checked";
import { dayMinutes, useDayCount } from "./PlanTiles";

/**
 * B173 (Buddy): the day at a glance on the home page, with Cloudy leaning over the edge of the card. How many of
 * today's tasks are done, what they are, and one button that leads through the day (B233). Nothing on a paused day, past
 * Free's first week, or before / after the plan: NoDay under it says why. No scores, no percentages (rule 1).
 */
export function GoCards({ kids }: { kids: Child[] }) {
  return kids.map((c) => <GoCard key={c.id} child={c} />);
}

/** A tick for every task of plan day `on`: exercises first, then games, as on the day page. */
export function dayTicks(db: DB, childId: string, on: number): boolean[] {
  const d = sel.roadmap(db, childId)?.days[on];
  if (!d) return [];
  const tasks = sel.tasksDone(db, childId);
  const games = sel.gamesDone(db, childId);
  return [
    ...d.exercises.map((e) => tasks.some((x) => x.day === on && x.videoId === e.videoId)),
    ...d.games.map((_, i) => games.some((x) => x.day === on && x.index === i)),
  ];
}

/** Today's plan day with its ticks; null: no day to show. */
export function goDay(db: DB, childId: string) {
  if (sel.parts(db, childId, ["plan"]) !== "here") return null;
  const plan = sel.roadmap(db, childId);
  const today = localDate();
  const on = plan ? sel.planDayOn(db, childId, today) : null;
  const free = sel.freeDays(db, childId);
  if (!plan || typeof on !== "number" || !plan.days[on] || (free !== null && on >= free)) return null;
  const items = dayTicks(db, childId, on);
  if (items.length === 0) return null;
  return { d: plan.days[on], on, today, items, done: items.filter(Boolean).length };
}

function Beads({ items, done }: { items: boolean[]; done: number }) {
  const t = useT();
  return (
    <p className="fk-go-bar">
      {items.map((_, i) => (
        <i key={i} data-on={i < done || undefined} aria-hidden />
      ))}
      <b>
        {done}/{items.length} <span className="sr-only">{t("today.isDone")}</span>
      </b>
    </p>
  );
}

const startKey = (done: number) => (done > 0 ? "day.continue" : "day.start");

function GoCard({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  const count = useDayCount();
  const day = goDay(db, child.id);
  if (!day) return null;
  const { d, items, done } = day;
  return (
    <section className="fk-go" aria-labelledby={`go-${child.id}`} data-go={child.id}>
      <div className="fk-go-lean" aria-hidden>
        <CloudySoft face="glad" shadow={false} />
        <Fluff />
      </div>
      <div className="min-w-0">
        <h2 id={`go-${child.id}`} className="text-xl font-extrabold">
          {done === items.length ? t("day.over") : t("plan.today")} · {child.name}
        </h2>
        <Beads items={items} done={done} />
        <p className="fk-go-chips">
          <span>{count(d)}</span>
          <span>{t("plan.minutes", { n: dayMinutes(d).total })}</span>
          <Link href={`/parent/path/${child.id}`}>{t("path.day", { n: day.on + 1 })} ›</Link>
        </p>
      </div>
      {done === items.length ? (
        <Link href="/play" className="fk-go-btn" data-over>
          <span>{t("day.over.more")}</span>
        </Link>
      ) : (
        <Link href={`/parent/day/${child.id}`} className="fk-go-btn">
          <span>{t(startKey(done))}</span>
          <i aria-hidden>
            <ArrowRight className="size-5" strokeWidth={2.6} />
          </i>
        </Link>
      )}
    </section>
  );
}

/**
 * Cloud Islands (chosen 23 Dec 2026): each child's own island, and under it the next task of today with one button. A
 * flower or a mushroom grows for every task finished today; trees and a house stay for good, one more after 1, 2, 4,
 * 8 and 12 days with something done. A day that was not done takes nothing away. On a paused day Cloudy rests and only
 * the island shows: NoDay under it says why.
 * B238 (Bekzod, 28 Dec 2026: as in Duolingo, on an island with Cloudy and what is to come above): the islands of the
 * next three days wait in the clouds and lead to the whole path (DayPath.tsx). On the first visit of a new day today's
 * island comes down from there.
 */
export function IslandDays({ kids }: { kids: Child[] }) {
  return kids.map((c) => <IslandDay key={c.id} child={c} />);
}

/** The next three days of the plan (on a paused day: from the day that comes after the pause). `soon`: the first of them is tomorrow. */
function daysAhead(db: DB, childId: string): { ahead?: number[]; soon: boolean } {
  const dates = sel.planDates(db, childId);
  const next = dates.findIndex((d) => d > localDate());
  if (next < 0) return { soon: false };
  return { ahead: [next, next + 1, next + 2].filter((i) => i < dates.length), soon: dates[next] === localDate(Date.now() + 86_400_000) };
}

/** True on the first visit since the plan moved to a new day (this browser only; never on the very first visit). */
function useNewDay(childId: string, on: number | "paused" | null) {
  const key = `fk_path_${childId}`;
  const [fresh] = useState(() => {
    try {
      const seen = localStorage.getItem(key);
      return seen !== null && typeof on === "number" && on > Number(seen);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      if (typeof on === "number") localStorage.setItem(key, String(on));
    } catch {
      /* blocked storage: no arrival */
    }
  }, [key, on]);
  return fresh;
}

function IslandDay({ child }: { child: Child }) {
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const count = useDayCount();
  const arrive = useNewDay(child.id, sel.planDayOn(db, child.id, localDate()));
  const plan = sel.parts(db, child.id, ["plan"]) === "here" ? sel.roadmap(db, child.id) : null;
  if (!plan) return null;
  const on = sel.planDayOn(db, child.id, localDate());
  const active = new Set([...sel.tasksDone(db, child.id), ...sel.gamesDone(db, child.id)].map((x) => x.day));
  if (typeof on === "number") active.delete(on);
  const day = goDay(db, child.id);
  const { ahead, soon } = daysAhead(db, child.id);
  const allDone = !!day && day.done === day.items.length;
  const next = day ? day.items.indexOf(false) : -1;
  const exercise = day?.d.exercises[next];
  const video = exercise && sel.video(db, exercise.videoId);
  const game = day?.d.games[next - (day?.d.exercises.length ?? 0)];
  return (
    <section className="fk-isle" aria-labelledby={`go-${child.id}`} data-go={child.id} data-buddy-hello>
      <div className="relative">
        <IslandCloudy days={active.size} today={day?.done ?? 0} face={on === "paused" ? "sleepy" : allDone ? "glad" : "calm"} ahead={ahead} next={soon ? t("path.tomorrow") : undefined} arrive={arrive} />
        {ahead && <Link href={`/parent/path/${child.id}`} className="fk-isle-way" aria-label={t("path.open")} />}
      </div>
      {!day ? (
        <h2 id={`go-${child.id}`} className="sr-only">
          {child.name}
        </h2>
      ) : (
        <div className="fk-isle-sheet">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <h2 id={`go-${child.id}`} className="text-sm font-bold text-muted">
              {t("plan.today")} · {child.name} · {t("plan.minutes", { n: dayMinutes(day.d).total })}
            </h2>
            <Link href={`/parent/path/${child.id}`} className="-my-2 inline-flex min-h-11 items-center gap-1 text-sm font-extrabold text-primary">
              {t("path.day", { n: day.on + 1 })} <ChevronRight className="size-4" aria-hidden />
            </Link>
          </div>
          <p className="mt-1 break-words text-2xl font-extrabold leading-tight text-ink">
            {allDone ? t("day.over") : game ? t(`game.${game.kind}`) : (video?.title[lang] ?? count(day.d))}
          </p>
          {(game || video) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-muted">
              <p>
                {t(game ? "plan.tile.game" : "plan.tile.video")} · {t("plan.minutes", { n: game ? game.minutes : dayMinutes(day.d).perExercise })}
              </p>
              {video && isChecked(video, lang) && <CheckedBySpecialist />}
            </div>
          )}
          <Beads items={day.items} done={day.done} />
          {allDone ? (
            <Link href="/play" className="fk-pill" data-kind="second" data-over>
              {t("day.over.more")}
            </Link>
          ) : (
            <Link href={`/parent/day/${child.id}`} className="fk-pill" data-kind="main">
              {t(startKey(day.done))}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
