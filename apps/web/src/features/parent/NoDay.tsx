"use client";

import { BlockError } from "@/components/BlockError";
import { Avatar, Button, Card, LinkButton, useAction } from "@/components/ui";
import { BlockSkeleton } from "@/components/Waiting";
import { api, sel, useDb, type DB } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { fmtDate } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import type { Child } from "@/lib/types";
import { goDay } from "./goDay";
import { ProLock } from "./ProLock";

/** The questions of a child without a plan, back to where they stopped (B136). */
export function questionsHref(db: DB, childId: string) {
  const round = sel.intakeRound(db, childId);
  const quick = !!round && !round.completedAt && (round.questionnaire ?? "p41") !== "p41";
  return `/parent/children/new?child=${childId}${quick ? "&quick=1" : ""}`;
}

/** B233: a child without a "Start the day" button today: why, and the one button that helps. */
export function NoDay({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const reload = useAction(api.reload);
  const resume = useAction(api.resumeToday);
  const state = sel.parts(db, child.id, ["plan"]);
  if (state === "pending") return <BlockSkeleton />;
  if (state !== "here") return <BlockError onRetry={() => reload.run(child.id, "plan")} />;
  if (goDay(db, child.id)) return null;

  const plan = sel.roadmap(db, child.id);
  const today = localDate();
  const on = plan ? sel.planDayOn(db, child.id, today) : null;
  const free = sel.freeDays(db, child.id);
  return (
    <div className="mb-6" data-no-day={child.id}>
    <Card className="space-y-4">
      <h2 tabIndex={-1} className="flex items-center gap-3 text-xl font-extrabold text-ink outline-none">
        <Avatar emoji={child.avatar} size={40} tone="lavender" /> {child.name}
      </h2>
      {!plan ? (
        <>
          <p className="text-muted">{t("child.finish.questions.d", { name: child.name })}</p>
          <LinkButton href={questionsHref(db, child.id)} size="lg">
            {t("child.finish.questions")}
          </LinkButton>
        </>
      ) : on === "paused" ? (
        <>
          <p className="text-muted">{t("today.paused")}</p>
          <Button size="lg" pending={resume.pending} onClick={() => resume.run(child.id)}>
            {t("today.resume")}
          </Button>
          {resume.error && <p role="alert" className="text-sm font-semibold text-primary">{resume.error}</p>}
        </>
      ) : typeof on === "number" && free !== null && on >= free ? (
        <ProLock text={t("plans.lock.today")} />
      ) : today < plan.startDate ? (
        <p className="text-muted">{t("today.notYet", { date: fmtDate(plan.startDate, lang) })}</p>
      ) : (
        <>
          <p className="text-muted">{t("today.finished")}</p>
          <LinkButton href={`/parent/plan#plan-${child.id}`} size="lg">
            {t("home.plan.new")}
          </LinkButton>
        </>
      )}
    </Card>
    </div>
  );
}
