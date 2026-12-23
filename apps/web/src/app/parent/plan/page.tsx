"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Avatar, Card, LinkButton, PageHeader } from "@/components/ui";
import { QUICK_START } from "@/features/parent/FirstScreen";
import { CloudyHello } from "@/features/parent/CloudyHello";
import { PlanTab } from "@/features/intake/PlanTab";
import { age } from "@/features/parent/lib";
import { dayMinutes } from "@/features/parent/PlanTiles";
import { sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { fmtPlanDay } from "@/lib/format";
import { useTitleIsle } from "@/components/islandsLook";
import { useLang, useT } from "@/lib/i18n";
import type { Child } from "@/lib/types";

/**
 * "Plan" (B100, spec 2.4): the child's plan and progress. It reuses the existing child page and its tabs: one child
 * shows the plan here with the way to the other tabs; several children are a list to choose from.
 */
/** "Monday, 30 November · Ali · about 17 min": today's date, then each child with a plan day today and its time. */
function TodayLine({ kids }: { kids: Child[] }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const today = localDate();
  const parts = kids.flatMap((c) => {
    const on = sel.planDayOn(db, c.id, today);
    const d = typeof on === "number" ? sel.roadmap(db, c.id)?.days[on] : undefined;
    return d ? [`${c.name} · ${t("planpage.total", { n: dayMinutes(d).total })}`] : [];
  });
  return [fmtPlanDay(today, lang), ...parts].join(" · ");
}

export default function PlanPage() {
  const isle = useTitleIsle(false);
  const t = useT();
  const db = useDb();
  const me = sel.me(db);
  if (!me) return null;
  const kids = sel.childrenOf(db, me.id);

  return (
    <>
      {/* B140 (Update 5 spec 5): the parents' own words; under them the date in words, the child and the day's time. */}
      <PageHeader art={isle} title={t("planpage.today.title")} subtitle={<TodayLine kids={kids} />} />
      <CloudyHello kids={kids} />
      {kids.length === 0 ? (
        <Card className="flex flex-col items-start gap-4">
          <p className="max-w-xl text-muted">{t("planpage.none")}</p>
          <LinkButton href={QUICK_START}>{t("first.start")}</LinkButton>
        </Card>
      ) : (
        <div className="space-y-8">
          {kids.map((c) => (
            <section key={c.id} aria-labelledby={`plan-${c.id}`} className="space-y-4">
              <Link href={`/parent/child/${c.id}`} className="group inline-flex items-center gap-3 rounded-2xl">
                <Avatar emoji={c.avatar} size={48} tone="lavender" />
                <span>
                  <span id={`plan-${c.id}`} className="block text-xl font-extrabold text-ink">
                    {c.name}
                  </span>
                  <span className="block text-sm text-muted">
                    {t("common.years", { n: age(c.birthYear) })} · {t("parent.tab.progress")}
                  </span>
                </span>
                <ChevronRight className="size-5 text-muted transition group-hover:translate-x-1" aria-hidden />
              </Link>
              <PlanTab child={c} />
            </section>
          ))}
        </div>
      )}
    </>
  );
}
