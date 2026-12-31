"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTitleIsle } from "@/components/islandsLook";
import { Avatar, Card, LinkButton, PageHeader } from "@/components/ui";
import { Needs } from "@/components/Waiting";
import { QUICK_START } from "@/features/parent/FirstScreen";
import { LevelBoard } from "@/features/parent/LevelBoard";
import { ProLock } from "@/features/parent/ProLock";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";

/** B239: how hard the games are in each area, 1 to 10. FlexiKeys sets it; a parent may correct it. */
export default function Page() {
  const isle = useTitleIsle();
  const t = useT();
  const db = useDb();
  const me = sel.me(db);
  const kids = me ? sel.childrenOf(db, me.id) : [];
  const [picked, setPicked] = useState<string | null>(null);
  const child = kids.find((c) => c.id === picked) ?? kids[0];

  return (
    <>
      <PageHeader art={isle} title={t("levels.title")} subtitle={t("levels.lead")} />
      {!child ? (
        <Card className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="max-w-md text-muted">{t("levels.noChild")}</p>
          <LinkButton href={QUICK_START}>
            <Plus className="size-4" aria-hidden /> {t("parent.home.addChild")}
          </LinkButton>
        </Card>
      ) : (
        <div className="space-y-5">
          {kids.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-1" role="radiogroup" aria-label={t("parent.ai.child")}>
              {kids.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={c.id === child.id}
                  onClick={() => setPicked(c.id)}
                  className={`flex shrink-0 items-center gap-3 rounded-2xl p-3 text-left font-bold transition ${c.id === child.id ? "bg-surface shadow-soft ring-2 ring-primary" : "hover:bg-surface/70"}`}
                >
                  <Avatar emoji={c.avatar} size={40} tone="lavender" /> {c.name}
                </button>
              ))}
            </div>
          )}
          <div className="max-w-2xl space-y-2 text-muted">
            <p>{t("levels.how")}</p>
            <p>{t("levels.mix")}</p>
          </div>
          {!sel.isPro(db, child.id) && <ProLock text={t("levels.lock")} />}
          <Needs key={child.id} childId={child.id} parts={["progress"]}>
            <LevelBoard childId={child.id} />
          </Needs>
        </div>
      )}
    </>
  );
}
