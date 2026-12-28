"use client";

import { useParams } from "next/navigation";
import { Empty, LinkButton } from "@/components/ui";
import { GuidedDay } from "@/features/parent/GuidedDay";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";

/** B233: today, one thing at a time (the layout leaves the menu out here). */
export default function Page() {
  const t = useT();
  const db = useDb();
  const { child: id } = useParams<{ child: string }>();
  const me = sel.me(db);
  const child = me && sel.childrenOf(db, me.id).find((c) => c.id === id);
  if (!child)
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <Empty>{t("err.not_found")}</Empty>
        <LinkButton href="/parent" variant="outline">
          {t("common.home")}
        </LinkButton>
      </div>
    );
  return <GuidedDay key={child.id} child={child} />;
}
