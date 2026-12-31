"use client";

import "@/messages/child";
import Link from "next/link";
import { LangSwitch, Logo } from "@/components/brand";
import { BareIsle } from "@/components/Island";
import { useIslands } from "@/components/islandsLook";
import { Mascot } from "@/components/Mascot";
import { Avatar, buttonClass, LinkButton, useAction } from "@/components/ui";
import { PageSpinner } from "@/components/Waiting";
import { QUICK_START } from "@/features/parent/FirstScreen";
import { ChildMode, PLANNED_KEY, type PlannedGame } from "@/features/play/ChildMode";
import { localDate } from "@/lib/api/schema";
import { Target } from "@/features/play/Target";
import { api, sel, useDb } from "@/lib/api";
import { parseRun } from "@/lib/dayRun";
import { useT } from "@/lib/i18n";
import { useMounted } from "@/lib/store";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

/** /play — child mode if a child token exists, otherwise "Who is playing?" for a signed-in parent. */
function PlayPage() {
  const mounted = useMounted();
  const db = useDb();
  const t = useT();
  const islands = useIslands();
  const start = useAction(api.startChildMode);
  const [blocked, setBlocked] = useState<string | null>(null);
  const params = useSearchParams();
  const auth = sel.childAuth(db);
  const child = auth && sel.child(db, auth.childId);
  // B169: the open tiers, the touch settings and Free or Pro are needed before the first game, never in the middle of it:
  // child mode opened once stays open while they are read again.
  const waits = child && (sel.pending(db, child.id, "progress") || sel.pending(db, child.id, "access") || sel.pending(db, "family", "family-plan"));
  const ready = mounted && !sel.loading(db) && !waits;
  const [opened, setOpened] = useState<string | null>(null);
  if (ready && child && opened !== child.id) setOpened(child.id);
  if (!ready && !(child && opened === child.id)) return <PageSpinner />;

  if (auth && child) return <ChildMode key={child.id} child={child} planned={plannedFrom(params)} run={params.get("game") ? undefined : parseRun(stored())} />;

  const me = sel.me(db);
  const kids = me?.role === "parent" ? sel.childrenOf(db, me.id) : [];

  return (
    <div className="min-h-dvh fk-dawn">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 p-4">
        <Logo />
        <div className="flex items-center gap-2">
          <LangSwitch compact />
          {me && (
            <Link href={`/${me.role}`} className={buttonClass("ghost", "sm")}>
              {t("nav.dashboard")}
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 pb-16 pt-6 text-center">
        <Mascot mood="wave" size={180} />
        {me?.role === "parent" ? (
          <>
            <h1 className="text-3xl font-extrabold text-ink sm:text-4xl">{t("play.who")}</h1>
            <p className="text-lg text-muted">{kids.length ? t("play.who.sub") : t("play.who.none")}</p>
            <div className="flex flex-wrap justify-center gap-3 sm:gap-5">
              {kids.map((c) => (
                <Target
                  key={c.id}
                  label={c.name}
                  onSelect={async () => setBlocked((await start.run(c.id)) === undefined ? c.id : null)}
                  className={`flex flex-col items-center gap-2 rounded-fk-lg border-4 border-surface bg-surface shadow-soft ${islands ? "p-3 sm:p-5" : "min-w-40 p-5"}`}
                >
                  {islands ? (
                    <span className="grid w-[7.4rem] justify-items-center sm:w-40" aria-hidden>
                      <span className="relative z-10 text-7xl leading-none">{c.avatar}</span>
                      <BareIsle className="-mt-5 w-full" />
                    </span>
                  ) : (
                    <Avatar emoji={c.avatar} size={96} />
                  )}
                  <span className="text-xl font-extrabold text-ink">{c.name}</span>
                </Target>
              ))}
            </div>
            {start.error && (
              <div role="alert" className="max-w-xl space-y-3 rounded-2xl bg-sun-soft px-4 py-3 text-sm font-semibold text-ink">
                <p>{start.error}</p>
                {blocked && (
                  <LinkButton href={`/parent/child/${blocked}#privacy`} size="sm" variant="outline">
                    {t("common.openPrivacy")}
                  </LinkButton>
                )}
              </div>
            )}
            {!kids.length && <LinkButton href={QUICK_START}>{t("play.who.add")}</LinkButton>}
          </>
        ) : (
          <>
            <h1 className="text-3xl font-extrabold text-ink sm:text-4xl">{t("play.signedOut.title")}</h1>
            <div className="flex flex-wrap justify-center gap-3">
              <LinkButton href="/login?next=/play" size="lg">
                {t("play.signedOut.parent")}
              </LinkButton>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

/** What the day page left for this tab: one planned game, or the whole day's run (B233). */
const stored = () => (typeof window === "undefined" ? "" : (sessionStorage.getItem(PLANNED_KEY) ?? ""));

/** B128: `/play?game=<kind>&day=<n>&i=<n>&date=<YYYY-MM-DD>` — a game of a plan day, opened from the day page.
 * useSearchParams, not window.location: right after router.push the browser's address may still be the old one.
 * Without it in the address, this tab's PLANNED_KEY: starting child mode makes the parent page's shell send the
 * browser to a bare /play, which can win the race with the day page's own address (live mode). */
function plannedFrom(params: { get: (key: string) => string | null }): PlannedGame | undefined {
  const q = params.get("game") ? params : new URLSearchParams(stored());
  const kind = q.get("game");
  const date = q.get("date") ?? "";
  const day = Number(q.get("day"));
  const index = Number(q.get("i"));
  if (!kind || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(day) || !Number.isInteger(index)) return undefined;
  return { kind, day, index, date, count: date <= localDate() };
}

export default function Page() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <PlayPage />
    </Suspense>
  );
}
