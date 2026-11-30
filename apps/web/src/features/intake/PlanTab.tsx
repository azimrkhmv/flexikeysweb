"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { fmtPlanDay } from "@/lib/format";
import { ProLock } from "@/features/parent/ProLock";
import { TherapistUpdates } from "@/features/parent/TherapistUpdates";
import { BlockError } from "@/components/BlockError";
import { useState } from "react";
import { Button, Card, Chip, Empty, LinkButton, useAction } from "@/components/ui";
import { inLang, Q_BY_ID, QUESTIONNAIRE, quickCheckDefaults, upgrade, visible } from "@/content/questionnaire";
import { api, sel, useDb } from "@/lib/api";
import { localDate, type DB } from "@/lib/api/schema";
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
  if (sel.failed(db, child.id, "plan")) return <BlockError onRetry={() => reload.run(child.id, "plan")} />;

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
      {!sel.accessSettings(db, child.id) && (
        <FinishCard title={t("child.finish.check")} text={t("child.finish.check.d", { name: child.name })} href={`/play/check?child=${child.id}`} />
      )}
      {plan.quick && <MoreExact child={child} />}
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
      {plan.exercisesAllowed ? (
        <>
          <p className="text-muted">{t("plan.why.safe")}</p>
          <p className="text-muted">{t("plan.why.time", { min: minutes })}</p>
          {plan.reasons.some((r) => r.source) && <p className="text-muted">{t("plan.why.research")}</p>}
        </>
      ) : (
        <p className="text-muted">{t(why)}</p>
      )}
    </Card>
  );
}

/** The message for a games-only plan: `<prefix>.gamesOnly` (no health consent), `.autism` or `.held` (see a doctor). */
export function gamesOnlyKey(db: DB, childId: string, prefix: "plan.why" | "intake.ready") {
  if (!sel.hasConsent(db, childId, "health")) return `${prefix}.gamesOnly`;
  const holds = sel.holds(db, childId);
  return holds.length && holds.every((h) => h === "autism_only") ? `${prefix}.autism` : `${prefix}.held`;
}

function Weeks({ plan }: { plan: Roadmap }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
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
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plan.days.slice(week * 7, week * 7 + 7).map((d, n) => {
            const date = dates[week * 7 + n];
            return (
              <li key={date} className={`fk-card min-w-0 ${date === today ? "fk-today ring-2 ring-primary" : ""}`}>
                {/* B128: the whole card opens the day (a real link: keyboard and screen readers). */}
                <Link
                  href={`/parent/plan/${plan.childId}/${date}`}
                  className="group flex h-full flex-col gap-3 rounded-[inherit] p-4 outline-offset-2 hover:bg-surface-2/60 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span data-plan="date" className="flex flex-wrap items-center gap-2 font-extrabold text-ink">
                    {fmtPlanDay(date, lang)} {date === today && <Chip tone="teal">{t("plan.today")}</Chip>}
                  </span>
                  <span className="block">
                    <span className="block text-xs font-bold uppercase text-muted">{t("plan.games")}</span>
                    <span className="mt-1 block space-y-1">
                      {d.games.map((g, k) => (
                        <span key={k} data-plan="game" className="block break-words text-sm text-ink">
                          {t(`game.${g.kind}`)} · <span className="text-muted">{t("plan.minutes", { n: g.minutes })}</span>
                        </span>
                      ))}
                    </span>
                  </span>
                  {d.exercises.length > 0 && (
                    <span className="block">
                      <span className="block text-xs font-bold uppercase text-muted">{t("plan.exercises")}</span>
                      <span className="mt-1 block space-y-1">
                        {d.exercises.map((e) => {
                          const v = sel.video(db, e.videoId);
                          return (
                            <span key={e.videoId} data-plan="exercise" className="block break-words text-sm text-ink">
                              {v?.title[lang] ?? e.videoId}
                              {v?.tool && <span className="block text-xs text-muted">{t("plan.tool", { tool: t(`tool.${v.tool}`) })}</span>}
                            </span>
                          );
                        })}
                      </span>
                    </span>
                  )}
                  <span className="mt-auto text-sm font-bold text-primary">{t("day.open")}</span>
                </Link>
              </li>
            );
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
  const names = areas.length && areas.length <= 3 ? new Intl.ListFormat(lang, { type: "conjunction" }).format(areas) : "";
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
