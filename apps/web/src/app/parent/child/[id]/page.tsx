"use client";

import { Tabs } from "@base-ui/react/tabs";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Play } from "lucide-react";
import { BlockBoundary } from "@/components/BlockError";
import { Needs } from "@/components/Waiting";
import { Avatar, Button, Empty, useAction } from "@/components/ui";
import { PlanTab } from "@/features/intake/PlanTab";
import { PLANNED_KEY } from "@/features/play/ChildMode";
import { AacTab, ChangesTab, PrivacyTab, ProgressTab, SettingsTab, SharingTab, OWNER_TABS, TABS, type Tab } from "@/features/parent/ChildTabs";
import { age, learns } from "@/features/parent/lib";
import { api, sel, useDb } from "@/lib/api";
import { useTitleIsle } from "@/components/islandsLook";
import { useLang, useT } from "@/lib/i18n";

export default function ChildPage() {
  const isle = useTitleIsle();
  const t = useT();
  const [lang] = useLang();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const db = useDb();
  const me = sel.me(db);
  // Page only renders after hydration (AppShell gate), so reading the hash here is safe.
  const [tab, setTab] = useState<Tab>(() => {
    const h = (typeof window === "undefined" ? "" : window.location.hash.slice(1)) as Tab;
    return TABS.includes(h) ? h : "plan";
  });
  const start = useAction(api.startChildMode);
  const child = sel.child(db, id);
  const rel = me ? sel.access(db, me.id, id) : null;
  // A helper does daily use only (TASKS.md section 3): no sharing, settings or privacy (consents, export, delete).
  // B169: who owns the family is read behind the page; until then the owner's tabs wait, they are never refused.
  const ownerKnown = sel.parts(db, "family", ["family-helpers"]) === "here";
  const tabs = rel === "owner" ? TABS : TABS.filter((k) => !OWNER_TABS.includes(k));

  if (!me || !child || (rel !== "owner" && rel !== "helper"))
    return (
      <div className="space-y-4">
        <Empty>{t("err.not_found")}</Empty>
        <Link href="/parent" className="font-bold text-primary">
          {t("common.back")}
        </Link>
      </div>
    );

  const go = (next: Tab) => {
    setTab(next);
    history.replaceState(null, "", `#${next}`);
  };

  return (
    <>
      <Link href="/parent" className="fk-crumb mb-4 inline-flex items-center gap-1 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> {t("parent.nav.overview")}
      </Link>
      <div className={`fk-top mb-6 flex flex-wrap items-center gap-4 ${isle ? "fk-top-him" : ""}`}>
        {isle}
        <Avatar emoji={child.avatar} size={72} tone="lavender" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{child.name}</h1>
          <p className="text-muted">
            {t("common.years", { n: age(child.birthYear) })} · {learns(child.learningLang, lang, t)}
          </p>
        </div>
        <Button
          size="lg"
          className={isle ? "max-lg:-mr-16" : ""}
          pending={start.pending}
          onClick={async () => {
            sessionStorage.removeItem(PLANNED_KEY); // B128: free play, not a day's game
            if ((await start.run(child.id)) !== undefined) router.push("/play");
          }}
        >
          <Play className="size-5" aria-hidden /> {t("parent.child.playNow")}
        </Button>
      </div>
      {start.error && (
        <p role="alert" className="mb-4 text-sm font-semibold text-primary">
          {start.error}
        </p>
      )}
      {sel.parts(db, child.id, ["consents"]) === "here" && !sel.hasConsent(db, child.id, "core") && (
        // No consent recorded (e.g. a profile from the mobile app): nothing is saved until the parent gives it.
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sun-soft px-4 py-3">
          <p className="text-sm font-semibold text-ink">{t("parent.privacy.coreMissing")}</p>
          {tab !== "privacy" && rel === "owner" && (
            <Button size="sm" variant="outline" onClick={() => go("privacy")}>
              {t("common.openPrivacy")}
            </Button>
          )}
        </div>
      )}

      {/* B118: Base UI tabs (arrow keys, Home/End and the tab roles); the look stays the same. */}
      <Tabs.Root value={tab} onValueChange={(k) => go(k as typeof tab)}>
        <Tabs.List activateOnFocus aria-label={child.name} className="mb-6 flex gap-1 overflow-x-auto rounded-full bg-surface-2 p-1">
          {tabs.map((k) => (
            <Tabs.Tab
              key={k}
              value={k}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-bold transition ${tab === k ? "bg-surface text-primary shadow-soft" : "text-muted hover:text-ink"}`}
            >
              {t(`parent.tab.${k}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value={tab} tabIndex={0}>
          {/* B127: a tab that fails shows its own short error with "Try again"; the header and the other tabs work. */}
          <BlockBoundary key={tab}>
            {tab === "plan" && <PlanTab child={child} />}
            {tab === "progress" && <ProgressTab childId={child.id} />}
            {tab === "changes" && (
              <Needs childId={child.id} parts={["access"]}>
                <ChangesTab childId={child.id} />
              </Needs>
            )}
            {tab === "aac" && (
              <Needs childId={child.id} parts={["cards", "consents"]}>
                <AacTab childId={child.id} />
              </Needs>
            )}
            {!ownerKnown && OWNER_TABS.includes(tab) && <Needs childId="family" parts={["family-helpers"]}>{null}</Needs>}
            {rel === "owner" && tab === "sharing" && (
              <Needs childId={child.id} parts={["shares", "consents"]}>
                <SharingTab childId={child.id} goTab={go} />
              </Needs>
            )}
            {/* Its fields start from the child's settings, the play check's included. */}
            {rel === "owner" && tab === "settings" && (
              <Needs childId={child.id} parts={["access"]}>
                <SettingsTab child={child} />
              </Needs>
            )}
            {rel === "owner" && tab === "privacy" && (
              <Needs childId={child.id} parts={["consents"]}>
                <PrivacyTab child={child} />
              </Needs>
            )}
          </BlockBoundary>
        </Tabs.Panel>
      </Tabs.Root>
    </>
  );
}
