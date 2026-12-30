"use client";

import { useState } from "react";
import { Mascot } from "@/components/Mascot";
import { Button, Card, useErrorText } from "@/components/ui";
import { SlowNote } from "@/components/Waiting";
import { FormError } from "@/features/auth/parts";
import { api, ApiError } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Roadmap } from "@/lib/types";

// B169 (2.2): the last step of the questions. While the plan is made the page says so; on an error or a slow
// connection "Try again" asks for the plan again and for nothing else: the answers are saved already, and the server
// gives the same plan when the first answer was only lost on the way.

interface Job {
  childId: string;
  round: number;
  quick: boolean;
  /** B260: the questions were skipped, so games only. */
  skip?: boolean;
}

export function useFinish() {
  const errText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<Job | null>(null); // saved; only the plan is still to come
  const [error, setError] = useState<string | null>(null);
  // No answer came: the server may have made the plan already, and then it takes no more answers for this round.
  const [unsure, setUnsure] = useState(false);
  const [plan, setPlan] = useState<Roadmap | null>(null);

  const make = async (j: Job): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      setPlan(await api.finishIntake(j.childId, j.round, j.quick, j.skip));
      return true;
    } catch (e) {
      setError(errText(e));
      setUnsure(e instanceof ApiError && ["timeout", "network"].includes(e.code));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    plan,
    skipped: !!job?.skip,
    /** The panel instead of the questions. */
    open: busy || !!job,
    busy,
    error,
    /** Back to the questions makes sense: the server said no, for example because an answer is missing. */
    canGoBack: !unsure,
    /** Saves the last answers (an error there goes back to the questions), then makes the plan. True: it is ready. */
    async run(save: () => Promise<Job>): Promise<boolean> {
      setBusy(true);
      setError(null);
      let j: Job;
      try {
        j = await save();
      } catch (e) {
        setBusy(false);
        throw e;
      }
      setJob(j);
      return make(j);
    },
    retry: () => (job ? make(job) : Promise.resolve(false)),
    back: () => setJob(null),
  };
}

export function FinishPanel({ name, finish, onRetry }: { name: string; finish: ReturnType<typeof useFinish>; onRetry: () => void }) {
  const t = useT();
  return (
    <Card className="mx-auto flex max-w-2xl flex-col items-center gap-4 p-8 text-center" as="section">
      <Mascot mood={finish.busy ? "thinking" : "calm"} size={120} />
      <div role="status">
        <h1 className="text-2xl font-extrabold text-ink">{t("intake.making", { name })}</h1>
      </div>
      {finish.busy ? (
        <SlowNote report />
      ) : (
        <>
          <FormError>{finish.error}</FormError>
          <div className="flex flex-wrap justify-center gap-3">
            {finish.canGoBack && (
              <Button variant="ghost" onClick={finish.back}>
                {t("intake.back")}
              </Button>
            )}
            <Button size="lg" onClick={onRetry}>
              {t("common.retry")}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
