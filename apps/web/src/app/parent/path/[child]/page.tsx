"use client";

import { useParams } from "next/navigation";
import { Empty, LinkButton, PageHeader } from "@/components/ui";
import { Needs } from "@/components/Waiting";
import { DayPath } from "@/features/parent/DayPath";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";

/** B238: the plan's 28 days as one path of islands (from the home page's island and from "More"). */
export default function Page() {
  const t = useT();
  const db = useDb();
  const { child: id } = useParams<{ child: string }>();
  const me = sel.me(db);
  const child = me && sel.childrenOf(db, me.id).find((c) => c.id === id);
  if (!child || (sel.parts(db, child.id, ["plan"]) === "here" && !sel.roadmap(db, child.id)))
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <Empty>{t(child ? "day.notInPlan" : "err.not_found")}</Empty>
        <LinkButton href="/parent" variant="outline">
          {t("common.home")}
        </LinkButton>
      </div>
    );
  return (
    <>
      <PageHeader title={t("path.title", { name: child.name })} subtitle={t("path.lead")} />
      <Needs childId={child.id} parts={["plan"]}>
        <DayPath key={child.id} child={child} />
      </Needs>
    </>
  );
}
