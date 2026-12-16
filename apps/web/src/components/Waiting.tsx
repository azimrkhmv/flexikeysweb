"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, LIVE, sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { reportSlowLoad } from "@/lib/live/http";
import { SLOW_MS, watchWait, type WaitStage } from "@/lib/waiting";
import { BlockError } from "./BlockError";
import { Button, buttonClass, Spinner, useAction } from "./ui";

// B169: no screen waits for ever, and no block shows "there is none" while its data is still on the way.

/** Counts from when it is shown. At 8 s the wait is reported once (live mode only: the demo has no server). */
function useWait(report: boolean): WaitStage {
  const path = usePathname();
  const [stage, setStage] = useState<WaitStage>("wait");
  useEffect(
    () =>
      watchWait((s) => {
        setStage(s);
        if (s === "slow" && report && LIVE) reportSlowLoad(path ?? "", SLOW_MS);
      }),
    [path, report],
  );
  return stage;
}

/**
 * The spinner of a whole page. After 8 s: "Still loading… Check your internet." and "Reload"; after 20 s also the way
 * to the home page. Calm words and colours: a child may be looking at it (rule 7), and no number is shown.
 */
export function PageSpinner() {
  const t = useT();
  const stage = useWait(true);
  return (
    <Spinner>
      {stage !== "wait" && (
        <div className="flex flex-col items-center gap-3 px-4 text-center">
          <p className="max-w-sm font-semibold text-ink">{t("wait.slow")}</p>
          <Button variant="outline" onClick={() => window.location.reload()}>
            {t("wait.reload")}
          </Button>
          {stage === "home" && (
            <Link href="/" className={buttonClass("ghost", "sm")}>
              {t("wait.home")}
            </Link>
          )}
        </div>
      )}
    </Spinner>
  );
}

/** "Still loading…" under something that already says what it is doing (a skeleton, the plan being made). */
export function SlowNote({ report = false }: { report?: boolean }) {
  const t = useT();
  return useWait(report) === "wait" ? null : <p className="text-sm text-muted">{t("wait.slow")}</p>;
}

/** The place of a block whose data is on its way: two soft bars, and the same words after 8 s. */
export function BlockSkeleton() {
  const t = useT();
  return (
    <div role="status" className="fk-card space-y-3 p-5" data-skeleton>
      <span className="sr-only">{t("common.loading")}</span>
      <div className="h-5 w-2/5 animate-pulse rounded-full bg-surface-2" aria-hidden />
      <div className="h-16 animate-pulse rounded-2xl bg-surface-2" aria-hidden />
      <SlowNote />
    </div>
  );
}

/**
 * A block that reads these parts of the child's data (or of the family's: childId "family", lib/live/parts.ts). Not
 * here yet: a skeleton. Did not load: one line with "Try again" (B127). The demo has everything at once.
 * `children` is drawn only when all parts are here, so what it reads is never half-loaded.
 */
export function Needs({ childId, parts, children }: { childId: string; parts: readonly string[]; children: ReactNode }) {
  const db = useDb();
  const reload = useAction(api.reload);
  const state = sel.parts(db, childId, parts);
  if (state === "here") return children;
  if (state === "pending" || reload.pending) return <BlockSkeleton />;
  return <BlockError onRetry={() => parts.filter((p) => sel.failed(db, childId, p)).forEach((p) => void reload.run(childId, p))} />;
}
