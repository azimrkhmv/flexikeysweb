"use client";

import "@/messages/child";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { buttonClass, Empty } from "@/components/ui";
import { PageSpinner } from "@/components/Waiting";
import { PlayMotion } from "@/features/activities/anim";
import { PlayCheck } from "@/features/play/PlayCheck";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useMounted } from "@/lib/store";

const noSubscribe = () => () => {};

/** /play/check?child=<id> — the play check, started by the parent from the child's page (spec §7). */
export default function PlayCheckPage() {
  const t = useT();
  const mounted = useMounted();
  const db = useDb();
  const query = new URLSearchParams(useSyncExternalStore(noSubscribe, () => window.location.search, () => ""));
  const childId = query.get("child");
  if (!mounted || sel.loading(db)) return <PageSpinner />;
  const me = sel.me(db);
  const child = me && childId ? sel.childrenOf(db, me.id).find((c) => c.id === childId) : undefined;
  // B169: signed out, or not a child of this family: it used to spin for ever.
  if (!child)
    return (
      <div className="mx-auto max-w-md space-y-4 p-6 text-center">
        <Empty>{t("err.not_found")}</Empty>
        <Link href="/parent" className={buttonClass("outline")}>
          {t("common.back")}
        </Link>
      </div>
    );
  return (
    <PlayMotion calm={!!child.support?.calm || !!child.support?.cvi}>
      <PlayCheck key={child.id} child={child} inDay={query.has("day")} />
    </PlayMotion>
  );
}
