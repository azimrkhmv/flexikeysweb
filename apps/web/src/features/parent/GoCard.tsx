"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CloudySoft, Fluff } from "@/components/CloudySoft";
import { sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { useT } from "@/lib/i18n";
import type { Child } from "@/lib/types";
import { dayMinutes, useDayCount } from "./PlanTiles";

/**
 * B173 (Buddy): the day at a glance on the home page, with Cloudy leaning over the edge of the card. How many of
 * today's tasks are done, what they are, and one button to the day page. Nothing on a paused day, past Free's first
 * week, or before / after the plan: the Today cards under it say why. No scores, no percentages (rule 1).
 */
export function GoCards({ kids }: { kids: Child[] }) {
  return kids.map((c) => <GoCard key={c.id} child={c} />);
}

function GoCard({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  const count = useDayCount();
  if (sel.parts(db, child.id, ["plan"]) !== "here") return null;
  const plan = sel.roadmap(db, child.id);
  const today = localDate();
  const on = plan ? sel.planDayOn(db, child.id, today) : null;
  const free = sel.freeDays(db, child.id);
  if (!plan || typeof on !== "number" || !plan.days[on] || (free !== null && on >= free)) return null;
  const d = plan.days[on];
  const tasks = sel.tasksDone(db, child.id);
  const games = sel.gamesDone(db, child.id);
  const items = [
    ...d.exercises.map((e) => tasks.some((x) => x.day === on && x.videoId === e.videoId)),
    ...d.games.map((_, i) => games.some((x) => x.day === on && x.index === i)),
  ];
  if (items.length === 0) return null;
  const done = items.filter(Boolean).length;
  return (
    <section className="fk-go" aria-labelledby={`go-${child.id}`} data-go={child.id}>
      <div className="fk-go-lean" aria-hidden>
        <CloudySoft face="glad" shadow={false} />
        <Fluff />
      </div>
      <div className="min-w-0">
        <h2 id={`go-${child.id}`} className="text-xl font-extrabold">
          {t("plan.today")} · {child.name}
        </h2>
        <p className="fk-go-bar">
          {items.map((_, i) => (
            <i key={i} data-on={i < done || undefined} aria-hidden />
          ))}
          <b>
            {done}/{items.length} <span className="sr-only">{t("today.isDone")}</span>
          </b>
        </p>
        <p className="fk-go-chips">
          <span>{count(d)}</span>
          <span>{t("plan.minutes", { n: dayMinutes(d).total })}</span>
        </p>
      </div>
      <Link href={`/parent/plan/${child.id}/${today}`} className="fk-go-btn">
        <span>{t(done === items.length ? "day.allDone" : done > 0 ? "day.continue" : "day.start")}</span>
        <i aria-hidden>
          <ArrowRight className="size-5" strokeWidth={2.6} />
        </i>
      </Link>
    </section>
  );
}
