"use client";

import Link from "next/link";
import { HelloCloudy } from "@/components/IslandCloudy";
import { PageHeader } from "@/components/ui";
import { FirstScreen } from "@/features/parent/FirstScreen";
import { GoCards, IslandDays } from "@/features/parent/GoCard";
import { Helpers } from "@/features/parent/Helpers";
import { NoDay } from "@/features/parent/NoDay";
import { PayReminder } from "@/features/parent/Offer";
import { RegionPrompt } from "@/features/parent/RegionPrompt";
import { useIslands } from "@/components/islandsLook";
import { sel, useDb } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";

/**
 * B233 (parents who tried it found the pages hard): one big button, "Start the day". The rest is behind "More".
 * B250: on a wide screen all of it fits the window, however low that is (`.fk-home` in globals.css). Four children or
 * more: a row for each, and the page scrolls.
 */
export default function ParentHome() {
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const me = sel.me(db);
  const islands = useIslands();
  if (!me) return null;
  const kids = sel.childrenOf(db, me.id);
  // Spec §14 PROPOSAL: the trial ends with a reminder 2 days before.
  const trialEnds = sel.trialEndsSoon(db, sel.familyOf(db, me.id));
  return (
    <div className={kids.length > 3 ? undefined : "fk-home"} data-kids={kids.length}>
      <PageHeader art={islands && kids.length > 0 ? undefined : <HelloCloudy isle={islands} />} title={t("parent.home.title", { name: me.name })} subtitle={kids.length > 0 ? t("home.lead") : undefined} />
      {kids.length === 0 ? <FirstScreen /> : islands ? <IslandDays kids={kids} /> : <GoCards kids={kids} />}
      {!islands && kids.map((c) => <NoDay key={c.id} child={c} />)}
      <div className="fk-home-more">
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
