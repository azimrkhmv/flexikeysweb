"use client";

import "@/messages/skills";
import { useState } from "react";
import { flushSync } from "react-dom";
import { Printer } from "lucide-react";
import { Avatar, Button, Card, Empty, PageHeader } from "@/components/ui";
import { LEVEL_BY_ID } from "@/content/levels";
import { sinceIso } from "@/features/parent/lib";
import { fmtDate } from "@/lib/format";
import { sel, useDb, type DB } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import type { Child } from "@/lib/types";

// Weekly report built from the child's own data (PRD §9.14). "PDF" = the browser's print-to-PDF.
function Reports() {
  const t = useT();
  const db = useDb();
  const me = sel.me(db);
  const [printId, setPrintId] = useState<string | null>(null);
  if (!me) return null;
  const kids = sel.childrenOf(db, me.id);

  const print = (id: string) => {
    flushSync(() => setPrintId(id));
    window.print();
    setPrintId(null);
  };

  return (
    <>
      <style>{`@media print { header, nav { display: none !important; } body { background: transparent; } }`}</style>
      <div className="print:hidden">
        <PageHeader title={t("parent.reports.title")} subtitle={t("parent.reports.subtitle")} />
      </div>
      {kids.length === 0 ? (
        <Empty />
      ) : (
        <div className="space-y-6">
          {kids.map((c) => (
            <div key={c.id} className={printId && printId !== c.id ? "print:hidden" : ""}>
              <WeeklyReport db={db} child={c} onPrint={() => print(c.id)} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function WeeklyReport({ db, child, onPrint }: { db: DB; child: Child; onPrint: () => void }) {
  const t = useT();
  const [lang] = useLang();
  const from = sinceIso(7);
  const sessions = sel.sessions(db, child.id).filter((s) => s.startedAt >= from);
  const minutes = sessions.reduce((a, s) => a + (s.minutes ?? 0), 0);
  const activities = sessions.reduce((a, s) => a + s.activities, 0);
  // Rule 1: the topics are listed in level order, with no score, bar or ranking.
  const played = sel.mastery(db, child.id).filter((m) => m.attempts > 0);
  const changes = sel.changes(db, child.id).filter((c) => c.at >= from);
  const aac = sel.aacStats(db, child.id);
  // The summary (B98) is made here from the plan and the skill areas, not by an AI: tasks done this week, and the areas
  // where the child is further than a week ago (only what went forward, and no number of a level).
  const plan = sel.roadmap(db, child.id);
  const done = sel.tasksDone(db, child.id).filter((x) => x.at >= from).length;
  const moved = sel.skillProgress(db, child.id).filter((a) => {
    const [before, now] = a.weeks.slice(-2).map((w) => w.level);
    return typeof before === "number" && typeof now === "number" && now > before;
  });

  return (
    <Card as="article" className="space-y-5 print:border-0 print:shadow-none">
      <header className="flex flex-wrap items-center gap-4">
        <Avatar emoji={child.avatar} size={56} tone="lavender" />
        <div className="min-w-0 flex-1 basis-40">
          <h2 className="text-xl font-extrabold">{t("parent.reports.week", { name: child.name })}</h2>
          <p className="text-sm text-muted">
            {fmtDate(from, lang)} — {t("common.today")}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onPrint} className="print:hidden">
          <Printer className="size-4" aria-hidden /> {t("parent.reports.pdf")}
        </Button>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [t("parent.reports.minutes"), minutes],
          [t("parent.reports.sessions"), sessions.length],
          [t("parent.reports.activities"), activities],
          [t("parent.reports.aac"), aac.sentences],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface-2 p-3">
            <dt className="text-xs font-bold text-muted">{k}</dt>
            <dd className="text-2xl font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 md:grid-cols-2">
        <section>
          <h3 className="mb-2 font-extrabold">{t("parent.reports.skills")}</h3>
          {played.length === 0 ? (
            <p className="text-sm text-muted">{t("common.none")}</p>
          ) : (
            <ul className="space-y-1.5 text-sm font-semibold text-muted">
              {played.map((m) => (
                <li key={m.skill}>• {LEVEL_BY_ID[m.skill]?.title[lang] ?? m.skill}</li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3 className="mb-2 font-extrabold">{t("parent.reports.changes")}</h3>
          {changes.length === 0 ? (
            <p className="text-sm text-muted">{t("parent.reports.noChanges")}</p>
          ) : (
            <ul className="space-y-1.5 text-sm text-muted">
              {changes.map((c) => (
                <li key={c.id}>• {t(c.reasonKey)}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {plan && (
        <section className="rounded-2xl bg-tint-2/60 p-4">
          <h3 className="mb-2 font-extrabold">{t("parent.reports.ai")}</h3>
          <p className="text-sm text-muted">
            {[
              done ? t("parent.reports.tasksDone", { n: done }) : t("parent.reports.noTasks"),
              ...(moved.length ? [t("parent.reports.moved", { areas: moved.map((a) => t(`skill.area.${a.area}`)).join(", ") })] : []),
              t("parent.reports.tip"),
            ].join(" ")}
          </p>
        </section>
      )}
    </Card>
  );
}

// Live mode: not connected to the server yet (PRD Phase 5/6).
export default function Page() {
  return <Reports />;
}
