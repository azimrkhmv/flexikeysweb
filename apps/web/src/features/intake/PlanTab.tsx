"use client";

import { useRouter } from "next/navigation";
import { ProLock } from "@/features/parent/ProLock";
import { DayCard, TodayCard } from "@/features/parent/PlanTiles";
import { TherapistUpdates } from "@/features/parent/TherapistUpdates";
import { BlockError } from "@/components/BlockError";
import { BlockSkeleton } from "@/components/Waiting";
import { useState } from "react";
import { Button, Card, Empty, LinkButton, useAction } from "@/components/ui";
import { inLang, Q_BY_ID, QUESTIONNAIRE, quickCheckDefaults, upgrade, visible } from "@/content/questionnaire";
import { api, sel, useDb } from "@/lib/api";
import { localDate, type DB } from "@/lib/api/schema";
import { fmtList } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import type { Child, Roadmap } from "@/lib/types";

// The 4-week roadmap, read-only (Today with one-tap Done is build #5). No scores, no percentages (spec rule 1).


export function PlanTab({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  const router = useRouter();
  const plan = sel.roadmap(db, child.id);
  const round = sel.intakeRound(db, child.id);
  const reintake = useAction(api.startReintake);
  const reload = useAction(api.reload);

  // B127: the plan did not load — only this block says so, with "Try again".
  if (sel.failed(db, child.id, "plan") && !reload.pending) return <BlockError onRetry={() => reload.run(child.id, "plan")} />;
  if (sel.parts(db, child.id, ["plan"]) !== "here") return <BlockSkeleton />; // B169: not here yet is not "no plan"

  if (!plan)
    return (
      <div className="space-y-6">
      <TherapistUpdates child={child} />
      {round && !round.completedAt ? (
        // B136: on the new questionnaire, back into the quick start at its first open screen (where the parent
        // stopped); before, the full questionnaire opened at section 1 with its required questions.
        <FinishCard
          title={t("child.finish.questions")}
          text={t("child.finish.questions.d", { name: child.name })}
          href={`/parent/children/new?child=${child.id}${(round.questionnaire ?? "p41") === "p41" ? "" : "&quick=1"}`}
        />
      ) : (
        <Empty>
          <span className="block">{t("plan.none")}</span>
          <LinkButton href={`/parent/children/new?child=${child.id}`} className="mt-4">
            {t("plan.start")}
          </LinkButton>
        </Empty>
      )}
      </div>
    );

  return (
    <div className="space-y-6">
      <TherapistUpdates child={child} />
      <HealthAgain child={child} />
      {sel.parts(db, child.id, ["access"]) === "here" && !sel.accessSettings(db, child.id) && (
        <FinishCard title={t("child.finish.check")} text={t("child.finish.check.d", { name: child.name })} href={`/play/check?child=${child.id}`} />
      )}
      {sel.questionsSkipped(db, child.id) ? (
        <FinishCard title={t("home.skipped", { name: child.name })} text={t("quick.skip.card")} href={`/parent/children/new?child=${child.id}&quick=1`} />
      ) : (
        plan.quick && sel.parts(db, child.id, ["answers", "consents"]) === "here" && <MoreExact child={child} />
      )}
      {/* B140: today's card with a tile per item. */}
      <TodayCard child={child} plan={plan} />
      <Why plan={plan} />
      <Weeks plan={plan} />
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="text-sm text-muted">{t("plan.check.d", { name: child.name })}</p>
        <LinkButton href={`/play/check?child=${child.id}`} variant="soft">
          {t("plan.check")}
        </LinkButton>
      </Card>
      {!plan.quick && (
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="text-sm text-muted">{t("plan.reintake.d")}</p>
        <Button
          variant="outline"
          pending={reintake.pending}
          onClick={async () => {
            if ((await reintake.run(child.id)) !== undefined) router.push(`/parent/children/new?child=${child.id}`);
          }}
        >
          {t("plan.reintake")}
        </Button>
      </Card>
      )}
    </div>
  );
}

/** B127: a step the parent has not finished — one calm card and a button that continues where they stopped. */
function FinishCard({ title, text, href }: { title: string; text: string; href: string }) {
  const t = useT();
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{title}</p>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
      <LinkButton href={href}>{t("child.finish.continue")}</LinkButton>
    </Card>
  );
}

/** B186: the health answers are gone and may be given again: one card that opens the health questions. */
export function HealthAgain({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  if (sel.parts(db, child.id, ["plan", "rounds", "answers", "consents"]) !== "here" || !sel.healthAgain(db, child.id) || sel.questionsSkipped(db, child.id)) return null;
  return <FinishCard title={t("child.finish.health")} text={t("child.finish.health.d")} href={`/parent/children/new?child=${child.id}&at=health`} />;
}

/** Two or three plain sentences from the rules' structured reasons (the AI rewrite comes with the assistant). */
function Why({ plan }: { plan: Roadmap }) {
  const t = useT();
  const db = useDb();
  // Games only: no health consent, autism only, or an answer that needs a doctor first (a red flag, IQ3, A4.8).
  const why = gamesOnlyKey(db, plan.childId, "plan.why");
  const goals = [...new Set(plan.reasons.map((r) => r.goal))];
  const minutes = plan.days[0] ? plan.days[0].games.reduce((s, g) => s + g.minutes, 0) * 2 : 10;
  return (
    // B128: long words (Uzbek compounds, research codes) wrap instead of running off the card at 360 px.
    <Card className="min-w-0 space-y-2 break-words [overflow-wrap:anywhere]">
      <h2 className="text-lg font-extrabold text-ink">{t("plan.why")}</h2>
      <p className="text-muted">{t("plan.why.goals", { goals: goals.map((g) => t(`intake.P33.${g}`).toLowerCase()).join(", ") })}</p>
      {plan.exercisesAllowed && !plan.days.some((d) => d.exercises.length) ? (
        <p className="text-muted">{t("plan.why.soon")}</p> // B236: no video is ready
      ) : plan.exercisesAllowed ? (
        <>
          <p className="text-muted">{t("plan.why.safe")}</p>
          <p className="text-muted">{t("plan.why.time", { min: minutes })}</p>
          {plan.reasons.some((r) => r.source) && <p className="text-muted">{t("plan.why.research")}</p>}
        </>
      ) : (
        sel.parts(db, plan.childId, ["answers", "consents"]) === "here" && <p className="text-muted">{t(why)}</p>
      )}
      <p className="text-muted">{t("plan.why.mix")}</p>
    </Card>
  );
}

/** The message for a games-only plan: `<prefix>.gamesOnly` (no health consent), `plan.why.again` (the health answers were
 * deleted and are asked again, B186), `.autism` or `.held` (see a doctor). */
export function gamesOnlyKey(db: DB, childId: string, prefix: "plan.why" | "intake.ready") {
  if (sel.questionsSkipped(db, childId)) return prefix === "plan.why" ? "quick.skip.card" : "intake.ready.gamesOnly"; // B260
  if (!sel.hasConsent(db, childId, "health")) return `${prefix}.gamesOnly`;
  if (prefix === "plan.why" && sel.healthAgain(db, childId)) return "plan.why.again";
  const holds = sel.holds(db, childId);
  return holds.length && holds.every((h) => h === "autism_only") ? `${prefix}.autism` : `${prefix}.held`;
}

function Weeks({ plan }: { plan: Roadmap }) {
  const t = useT();
  const db = useDb();
  const today = localDate();
  const dates = sel.planDates(db, plan.childId); // moved by paused days, like the Today screen
  const current = Math.max(0, Math.min(3, Math.floor(dates.indexOf(today) / 7)));
  const [week, setWeek] = useState(current);
  const free = sel.freeDays(db, plan.childId); // Free: the first week (A7.2)
  return (
    <section>
      <div role="group" aria-label={t("plan.tab")} className="fk-pills mb-4 flex gap-1 overflow-x-auto rounded-full bg-surface-2 p-1">
        {[0, 1, 2, 3].map((w) => (
          <button
            key={w}
            type="button"
            aria-pressed={week === w}
            onClick={() => setWeek(w)}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-bold ${week === w ? "bg-surface text-primary shadow-soft" : "text-muted"}`}
          >
            {t("plan.week", { n: w + 1 })}
          </button>
        ))}
      </div>
      {free !== null && week * 7 >= free ? (
        <ProLock text={t("plans.lock.weeks")} />
      ) : (
        // B140 (Update 5 spec 5): a small card per day (the whole card opens the day, B128).
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plan.days.slice(week * 7, week * 7 + 7).map((d, n) => {
            const date = dates[week * 7 + n];
            return <DayCard key={date} childId={plan.childId} date={date} d={d} n={n} today={date === today} />;
          })}
        </ul>
      )}
    </section>
  );
}

/** B103, spec 4.3: a plan from the quick start. One calm card names the sections still open; "Answer more" opens the
 * full questionnaire at the first of them, with the quick answers filled in. Finishing it builds the plan again. */
function MoreExact({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const round = sel.intakeRound(db, child.id);
  const health = sel.hasConsent(db, child.id, "health");
  const answers = round ? quickCheckDefaults(upgrade(sel.intakeAnswers(db, child.id, round.round))) : {};
  const open = visible(answers, localDate()).filter((id) => Q_BY_ID[id].required && (health || !Q_BY_ID[id].health) && answers[id] === undefined);
  // The areas of the Quick check still to answer ("A little" or "A lot"); more than three: the general line.
  const areas = QUESTIONNAIRE.questions.filter((q) => q.controls && open.some((id) => Q_BY_ID[id].step === q.controls)).map((q) => inLang(QUESTIONNAIRE.step_text, lang, q.controls!));
  const names = areas.length && areas.length <= 3 ? fmtList(areas, lang) : "";
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{t("quick.card.title")}</p>
        <p className="mt-1 text-sm text-muted">{names ? t("quick.card.text", { areas: names }) : t("quick.card.textAll")}</p>
      </div>
      <LinkButton href={`/parent/children/new?child=${child.id}`}>{t("quick.card.button")}</LinkButton>
    </Card>
  );
}
