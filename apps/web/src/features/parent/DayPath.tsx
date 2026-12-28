"use client";

import Link from "next/link";
import { useAntics } from "@/components/antics";
import { Fluff } from "@/components/CloudySoft";
import { HomeLink } from "@/components/HomeLink";
import { DayIsle, Far, Star } from "@/components/Island";
import { Mascot } from "@/components/Mascot";
import { SkyPath, type Stop } from "@/components/SkyPath";
import { sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { fmtPlanDay } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import { SHOP_BY_ID } from "@/content/shop";
import type { Child } from "@/lib/types";
import { useCloudyMoves } from "./cloudyStore";
import { dayTicks } from "./GoCard";

/** What drifts beside the path in each week (and clouds everywhere): the meadow, the forest, the village, the festival. */
const BESIDE: ("wood" | "village" | "balloon" | "kite" | null)[][] = [
  [null, null, null, "kite", null, null, null],
  [null, "wood", null, null, null, "wood", null],
  [null, "village", null, "kite", null, "village", null],
  [null, "balloon", null, "balloon", null, "balloon", "balloon"],
];
const BESIDE_WIDTH = { wood: 104, village: 104, balloon: 44, kite: 54 };

/** An island's width on the path (px); its ground lies 118 / 320 of that under its top (Island.tsx `DayIsle`). */
const WIDTH = 124;
const RISE = Math.round((WIDTH * 118) / 320);

/**
 * B238 (28 Dec 2026): the plan's 28 days as islands on one path that climbs through four worlds, a week each. Cloudy
 * stands on today's; days with everything done have a star, a day that was not done looks like any other (nothing is
 * lost), and the days to come wait pale in the clouds. Every island opens its day.
 */
export function DayPath({ child }: { child: Child }) {
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const moves = useCloudyMoves();
  const trick = useAntics(moves);
  const plan = sel.roadmap(db, child.id);
  if (!plan) return null;

  const dates = sel.planDates(db, child.id);
  const today = localDate();
  const on = sel.planDayOn(db, child.id, today);
  const coming = dates.findIndex((d) => d > today);
  // Paused: he sleeps on the island that comes next. The plan is over: he is glad on the last one.
  const at = typeof on === "number" ? on : coming < 0 ? dates.length - 1 : coming;
  const over = on === null && coming < 0;
  const ticks = dates.map((_, i) => dayTicks(db, child.id, i));
  const all = ticks.map((x) => x.length > 0 && x.every(Boolean));
  const free = sel.freeDays(db, child.id); // Free: the first week (A7.2); the other days open the page that says so
  const mood = on === "paused" ? { mood: "sleepy", act: "sleep" } as const : over ? { mood: "celebrate", act: "dance" } as const : trick;

  const beside = (i: number) => {
    const kind = BESIDE[Math.floor(i / 7)]?.[i % 7];
    return kind ? <Far kind={kind} width={BESIDE_WIDTH[kind]} /> : undefined;
  };
  const stops: Stop[] = dates.map((date, i) => ({
    key: date,
    far: i > at,
    side: beside(i),
    sign: i % 7 === 0 && (
      <span className="fk-week">
        {t("plan.week", { n: i / 7 + 1 })} · {t(`path.world.${i / 7 + 1}`)}
        {free !== null && i >= free && <b>Pro</b>}
      </span>
    ),
    node: (
      <Link
        href={`/parent/plan/${child.id}/${date}`}
        className="fk-day"
        style={{ width: WIDTH }}
        aria-current={date === today ? "date" : undefined}
        aria-label={[fmtPlanDay(date, lang), date === today && t("path.today"), all[i] && t("path.done")].filter(Boolean).join(", ")}
      >
        {i === at && !over && <span className="fk-path-light" style={{ top: RISE - WIDTH * 0.95 }} />}
        <DayIsle n={i} him={i === at} done={ticks[i].some(Boolean)} className="block w-full" />
        {all[i] && (
          <span className="fk-day-star">
            <Star size={36} className={i === at ? "fk-path-star" : ""} />
          </span>
        )}
        <span className="fk-day-name">{date === today ? t("plan.today") : fmtPlanDay(date, lang, true)}</span>
      </Link>
    ),
  }));

  const toNow = () => {
    const calm = !moves || matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector(".fk-journey [data-stop='now']")?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  };

  return (
    <section className="fk-journey" aria-label={t("path.title", { name: child.name })} data-buddy-hello>
      <div className="fk-journey-bar">
        <HomeLink />
        <button type="button" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 text-sm font-extrabold text-ink shadow-soft" onClick={toNow}>
          {child.avatar} {typeof on === "number" ? t("path.day", { n: on + 1 }) : child.name}
        </button>
      </div>
      <div className="fk-journey-top" aria-hidden>
        {(["puff", "wide", "low", "wide", "puff"] as const).map((kind, i) => (
          <Fluff key={i} kind={kind} />
        ))}
      </div>
      <SkyPath
        stops={stops}
        at={at}
        from={typeof on === "number" && at > 0 ? at - 1 : undefined}
        step={132}
        rise={RISE}
        foot={150}
        still={!moves}
        scroll
        him={
          <span className="absolute" style={{ left: -44, bottom: -9 }}>
            <Mascot mood={mood.mood} act={mood.act} size={88} hat={SHOP_BY_ID[child.equipped.hat ?? ""]?.emoji} tint={SHOP_BY_ID[child.equipped.color ?? ""]?.value} float={false} label="Cloudy" />
          </span>
        }
      />
      <span className="fk-meadow" aria-hidden />
    </section>
  );
}
