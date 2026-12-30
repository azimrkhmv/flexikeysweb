"use client";

import Link from "next/link";
import { useState } from "react";
import { flushSync } from "react-dom";
import { HelloCloudy } from "@/components/IslandCloudy";
import { PageHeader } from "@/components/ui";
import { FirstScreen } from "@/features/parent/FirstScreen";
import { GoCard, IslandHome } from "@/features/parent/GoCard";
import { goDay } from "@/features/parent/goDay";
import { Helpers } from "@/features/parent/Helpers";
import { NoDay } from "@/features/parent/NoDay";
import { PayReminder } from "@/features/parent/Offer";
import { OtherKids } from "@/features/parent/OtherKids";
import { RegionPrompt } from "@/features/parent/RegionPrompt";
import { useIslands } from "@/components/islandsLook";
import { sel, useDb } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";

/**
 * B233 (parents who tried it found the pages hard): one big button, "Start the day". The rest is behind "More".
 * B250: on a wide screen all of it fits the window, however low that is (`.fk-home` in globals.css). Four children or
 * more: the page scrolls.
 * B258: one island and one Cloudy, of the first child with something left to do today or the one the parent picked; the
 * other children are a line each under it.
 */
export default function ParentHome() {
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const me = sel.me(db);
  const islands = useIslands();
  const [picked, setPicked] = useState<string | null>(null);
  if (!me) return null;
  const kids = sel.childrenOf(db, me.id);
  const left = (id: string) => {
    const day = goDay(db, id);
    return day ? day.items.length - day.done : 0;
  };
  const planned = (id: string) => sel.parts(db, id, ["plan"]) === "here" && !!sel.roadmap(db, id);
  const child = kids.find((c) => c.id === picked) ?? kids.find((c) => left(c.id) > 0) ?? kids.find((c) => planned(c.id)) ?? kids[0];
  const pick = (id: string) => {
    flushSync(() => setPicked(id));
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("main h2")?.focus({ preventScroll: true }); // the pressed line is gone
  };
  // Spec §14 PROPOSAL: the trial ends with a reminder 2 days before.
  const trialEnds = sel.trialEndsSoon(db, sel.familyOf(db, me.id));
  return (
    <div className={kids.length > 3 ? undefined : "fk-home"} data-kids={Math.min(kids.length, 1)}>
      <PageHeader art={islands && kids.length > 0 ? undefined : <HelloCloudy isle={islands} />} title={t("parent.home.title", { name: me.name })} subtitle={kids.length > 0 ? t("home.lead") : undefined} />
      {!child ? <FirstScreen /> : islands ? <IslandHome key={child.id} child={child} /> : <GoCard child={child} />}
      {child && !islands && <NoDay child={child} />}
      <div className="fk-home-more">
        {child && <OtherKids child={child} kids={kids.filter((c) => c !== child)} free={!!goDay(db, child.id) && left(child.id) === 0} onPick={pick} />}
        <Helpers invitesOnly />
        <PayReminder />
        {trialEnds && (
          <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hill2 bg-tint-2/60 p-4 text-sm font-semibold text-ink">
            {t("plans.trialEnds", { date: fmtDate(trialEnds, lang) })}{" "}
            <Link href="/parent/billing" className="font-extrabold underline">
              {t("plans.lock.see")}
            </Link>
          </div>
        )}
        <RegionPrompt />
      </div>
    </div>
  );
}
