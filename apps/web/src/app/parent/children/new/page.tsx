"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BlockError } from "@/components/BlockError";
import { Needs, PageSpinner } from "@/components/Waiting";
import { QuestionnaireWizard } from "@/features/intake/Questionnaire";
import { QuickStart } from "@/features/intake/QuickStart";
import { IntakeWizard } from "@/features/intake/Wizard";
import { api, ApiError, LIVE, sel, useDb } from "@/lib/api";

/** Adding a child is the parent intake (spec §5): P1–P41, or the CEO's questionnaire (IQ4) when the round asks it. */
export default function NewChild() {
  return (
    <Suspense>
      <Gate />
    </Suspense>
  );
}

/** B169: the questions start from the child's saved answers, round and consents, so they open only when those are here.
 *  Once open they stay: a child added on the way, or data read again, never takes a half-answered screen away. */
function Gate() {
  const child = useSearchParams().get("child");
  const db = useDb();
  const [open, setOpen] = useState(false);
  const here = !child || sel.parts(db, child, ["plan", "answers", "consents"]) === "here";
  if (here && !open) setOpen(true);
  if (!here && !open) return <Needs childId={child!} parts={["plan", "answers", "consents"]}>{null}</Needs>;
  return <WithChild />;
}

function WithChild() {
  const params = useSearchParams();
  const router = useRouter();
  const child = params.get("child") ?? undefined;
  const db = useDb();
  const round = child ? sel.intakeRound(db, child) : null;
  // A new child gets the set the server hands out; the demo can try the other one with ?q=2026-10-16.
  const [active, setActive] = useState<string | null>(LIVE ? null : params.get("q"));
  // B169: no connection, or no answer in time, is not "the old question set": the parent asks again.
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (active === null && !lost)
      api
        .intakeQuestionnaire()
        .then(setActive)
        .catch((e) => (e instanceof ApiError && ["timeout", "network"].includes(e.code) ? setLost(true) : setActive("p41")));
  }, [active, lost]);
  // B169: this round is finished already (the page was opened again after the answer was lost on the way): nothing is
  // left to ask and the server takes no more answers, so the plan opens. Decided on opening, as `quick` below.
  const [over] = useState(() => LIVE && !!child && !!round?.completedAt && !!sel.roadmap(db, child));
  useEffect(() => {
    if (over) router.replace(`/parent/child/${child}`);
  }, [over, child, router]);
  // "Start, 2 minutes" (B103): the quick start, unless the child has a plan already (one of games only,
  // because the questions were skipped, does not count: B260); decided on opening, so its
  // "plan ready" screen stays when the plan arrives. "Answer more" opens the full questionnaire (no ?quick).
  const [quick] = useState(() => params.get("quick") === "1" && !(child && sel.roadmap(db, child) && !sel.questionsSkipped(db, child)));
  const set = round ? round.questionnaire ?? "p41" : active;
  if (over) return <PageSpinner />;
  if (set === null) return lost ? <BlockError onRetry={() => setLost(false)} /> : <PageSpinner />;
  const at = params.get("at"); // B128: "health" opens the health questions
  if (set === "p41") return <IntakeWizard childId={child} at={at} />;
  return quick ? <QuickStart childId={child} version={set} skip={params.get("skip") === "1"} /> : <QuestionnaireWizard childId={child} version={set} at={at} />;
}
