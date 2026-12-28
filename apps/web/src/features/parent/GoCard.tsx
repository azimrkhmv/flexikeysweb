"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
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

/** Today's plan day with a tick for every task (exercises first, then games, as on the day page); null: no day to show. */
export function goDay(db: DB, childId: string) {
  if (sel.parts(db, childId, ["plan"]) !== "here") return null;
  const plan = sel.roadmap(db, childId);
  const today = localDate();
  const on = plan ? sel.planDayOn(db, childId, today) : null;
  const free = sel.freeDays(db, childId);
  if (!plan || typeof on !== "number" || !plan.days[on] || (free !== null && on >= free)) return null;
  const d = plan.days[on];
  const tasks = sel.tasksDone(db, childId);
  const games = sel.gamesDone(db, childId);
  const items = [
    ...d.exercises.map((e) => tasks.some((x) => x.day === on && x.videoId === e.videoId)),
    ...d.games.map((_, i) => games.some((x) => x.day === on && x.index === i)),
  ];
  if (items.length === 0) return null;
  return { d, on, today, items, done: items.filter(Boolean).length };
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
 */
export function IslandDays({ kids }: { kids: Child[] }) {
  return kids.map((c) => <IslandDay key={c.id} child={c} />);
}

function IslandDay({ child }: { child: Child }) {
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const count = useDayCount();
  const plan = sel.parts(db, child.id, ["plan"]) === "here" ? sel.roadmap(db, child.id) : null;
  if (!plan) return null;
  const on = sel.planDayOn(db, child.id, localDate());
  const active = new Set([...sel.tasksDone(db, child.id), ...sel.gamesDone(db, child.id)].map((x) => x.day));
  if (typeof on === "number") active.delete(on);
  const day = goDay(db, child.id);
  const allDone = !!day && day.done === day.items.length;
  const next = day ? day.items.indexOf(false) : -1;
  const exercise = day?.d.exercises[next];
  const video = exercise && sel.video(db, exercise.videoId);
  const game = day?.d.games[next - (day?.d.exercises.length ?? 0)];
  return (
    <section className="fk-isle" aria-labelledby={`go-${child.id}`} data-go={child.id} data-buddy-hello>
      <IslandCloudy days={active.size} today={day?.done ?? 0} face={on === "paused" ? "sleepy" : allDone ? "glad" : "calm"} />
      {!day ? (
        <h2 id={`go-${child.id}`} className="sr-only">
          {child.name}
        </h2>
      ) : (
        <div className="fk-isle-sheet">
          <h2 id={`go-${child.id}`} className="text-sm font-bold text-muted">
            {t("plan.today")} · {child.name} · {t("plan.minutes", { n: dayMinutes(day.d).total })}
          </h2>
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
