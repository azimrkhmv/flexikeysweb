"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button, Card, useAction } from "@/components/ui";
import { Q_BY_ID, quickCheckDefaults, typedProblem, upgrade, type QAnswer, type QAnswers } from "@/content/questionnaire";
import { pView } from "@/content/questionnaireBridge";
import { FormError } from "@/features/auth/parts";
import { api, sel, useDb } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import type { IntakeValue } from "@/lib/types";
import { notify } from "@/components/Toasts";
import { FinishPanel, useFinish } from "./Finish";
import { Question, QuickCheck, startDraft, writeDraft } from "./Questionnaire";
import { CONSENT, firstOpen, quickScreens, today, unanswered } from "./quickScreens";
import { Ready } from "./Wizard";
import { PrivacyLink } from "@/components/PrivacyLink";

// Quick start (B103, spec 4): "Start, 2 minutes" asks the quick questions (questionnaire.ts quickVisible) one per
// screen, the six Quick check rows as one screen, with short dashes for progress and Back and Next. After the last
// one the first plan is built from these answers and marked quick; the round stays open for the full questionnaire.

/** `skip`: the parent pressed "Skip the questions" before the first one (B264), so the page of the basics opens. */
export function QuickStart({ childId: initialChild, version, skip: skipFirst = false }: { childId?: string; version: string; skip?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [uiLang] = useLang();
  const db = useDb();
  const [childId, setChildId] = useState<string | null>(initialChild ?? null);
  const child = childId ? sel.child(db, childId) : null;
  const round = childId ? sel.intakeRound(db, childId)?.round ?? 1 : 1;
  // B135 (founders' test, 29 Nov 2026): as the full questionnaire (B120), what the parent answers is also kept on this
  // phone (the same draft), so going offline or closing the page loses nothing.
  const draftKey = `fk-q-draft:${initialChild ?? "new"}`;
  const [typed, setAnswers] = useState<QAnswers>(() => ({ ...(childId ? upgrade(sel.intakeAnswers(db, childId, round)) : {}), ...startDraft(db, childId, draftKey) }));
  useEffect(() => writeDraft(draftKey, typed), [draftKey, typed]);
  const answers = quickCheckDefaults(typed);
  const health = childId ? sel.hasConsent(db, childId, "health") : false;
  const finish = useFinish();
  const plan = finish.plan;
  const [marked, setMarked] = useState(false);
  const [skipping, setSkipping] = useState(skipFirst && !initialChild); // B260
  const act = useAction(async (fn: () => Promise<unknown>) => fn());

  const screens = quickScreens(answers, health);
  const key = (s: string[]) => s[0];
  // The screen shown: the first one still open when the page opens (to come back where the parent stopped), then
  // only Next and Back move it, never an answer typed on it.
  const [at, setAt] = useState(() => key(firstOpen(screens, answers)));
  const screen = screens.find((s) => key(s) === at) ?? firstOpen(screens, answers);
  const pos = screens.indexOf(screen);
  const last = pos === screens.length - 1;

  // A new screen takes the focus, so a screen reader reads the next question.
  const top = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  const shownNow = key(screen);
  useEffect(() => {
    if (!opened.current) return void (opened.current = true);
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [shownNow]);

  const set = (id: string, v: QAnswer) => setAnswers((a) => ({ ...a, [id]: v }));
  const openIn = (ids: string[]) => ids.filter((id) => id !== CONSENT && ((Q_BY_ID[id].required && unanswered(answers[id])) || typedProblem(Q_BY_ID[id], answers[id], answers, today())));
  const open = openIn(screen);
  const valid = (ids: string[]) =>
    Object.fromEntries(ids.filter((id) => !unanswered(answers[id]) && !typedProblem(Q_BY_ID[id], answers[id], answers, today())).map((id) => [id, answers[id]])) as Record<string, IntakeValue>;

  // B135: offline, Next waits and says the answers are kept here; back online, this screen is saved.
  const saveNow = useRef<() => Promise<unknown>>(async () => {});
  useEffect(() => {
    saveNow.current = async () => {
      if (childId && screen[0] !== CONSENT) await api.saveAnswers(childId, round, valid(screen));
    };
  });
  useEffect(() => {
    const off = () => notify.offline(t("net.offline"));
    const on = async () => {
      try {
        await saveNow.current();
        notify.online(t("net.online"));
      } catch {
        notify.offline(t("net.offline"));
      }
    };
    if (!navigator.onLine) off();
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, [t]);

  const forget = (id: string) => {
    writeDraft(draftKey, null);
    writeDraft(`fk-q-draft:${id}`, null);
  };
  const next = () =>
    act.run(async () => {
      const to = screens[pos + 1];
      if (!to && childId) {
        if (!navigator.onLine) return void notify.offline(t("net.offline"));
        const ready = await finish.run(async () => {
          await api.saveAnswers(childId, round, valid(screen));
          return { childId, round, quick: true };
        });
        if (ready) forget(childId);
        return;
      }
      let id = childId;
      if (!id) {
        // The child is added once the basics are in (name and date of birth are on the first screens).
        if (to && Q_BY_ID[to[0]]?.step === "A") return go(to);
        if (!navigator.onLine) return void notify.offline(t("net.offline"));
        const c = await api.createChildFromIntake(valid(screens.filter((s) => Q_BY_ID[s[0]]?.step === "A").flat()), uiLang, version);
        id = c.id;
        setChildId(c.id);
        writeDraft("fk-q-draft:new", null); // the next new child starts empty; this one's answers follow below
        writeDraft(`fk-q-draft:${c.id}`, typed);
        router.replace(`/parent/children/new?child=${c.id}&quick=1`);
      } else {
        if (!navigator.onLine) return void notify.offline(t("net.offline"));
        await api.saveAnswers(id, round, valid(screen));
      }
      if (to) go(to);
    });
  const go = (to: string[]) => {
    setMarked(false);
    setAt(key(to));
  };
  const agree = async () => {
    await api.setConsent(childId!, "health", true);
    go(screens[pos + 1]); // the first health question
  };

  // B260 (Bekzod, 30 Dec 2026: "ideally parents should be answering all of the questions first, but if they don't want
  // to, they can just skip"): step A's four answers, then a standard plan of games for the child's age. No exercises:
  // without the answers nobody knows which are safe (product rule 2). The home page keeps asking, quietly.
  const basics = screens.filter((s) => Q_BY_ID[s[0]]?.step === "A").flat();
  const skipNow = () =>
    act.run(async () => {
      if (!navigator.onLine) return void notify.offline(t("net.offline"));
      let id = childId;
      const ready = await finish.run(async () => {
        if (id) await api.saveAnswers(id, round, { ...valid(basics), ...(screen[0] === CONSENT ? {} : valid(screen)) });
        else {
          id = (await api.createChildFromIntake(valid(basics), uiLang, version)).id;
          setChildId(id);
          writeDraft("fk-q-draft:new", null);
          router.replace(`/parent/children/new?child=${id}&quick=1`);
        }
        // All answered (the parent went back and pressed it there): the usual first plan.
        return { childId: id, round, quick: true, skip: !health || openIn(screens.flat()).length > 0 };
      });
      if (ready && id) forget(id);
    });
  const skip = () => {
    if (childId && !openIn(basics).length) return void skipNow();
    setMarked(false);
    setSkipping(true);
    window.scrollTo({ top: 0 });
  };
  // The page of the basics takes the focus, and the questions take it back.
  const wasSkipping = useRef(false);
  useEffect(() => {
    if (wasSkipping.current !== skipping) top.current?.focus({ preventScroll: true });
    wasSkipping.current = skipping;
  }, [skipping]);

  if (plan && child) {
    const p34 = pView(answers, today()).P34;
    return (
      <div>
        <Ready name={child.name} plan={plan} minutes={p34 === "30" ? 30 : p34 === "20" ? 20 : 10} childId={child.id} />
        <p className="mx-auto mt-4 max-w-2xl text-center text-sm text-muted">{finish.skipped ? t("quick.skip.ready", { name: child.name }) : t("quick.ready")}</p>
      </div>
    );
  }

  if (finish.open)
    return <FinishPanel name={child?.name ?? String(answers.A1 ?? "")} finish={finish} onRetry={() => void finish.retry().then((ready) => ready && childId && forget(childId))} />;

  if (skipping) {
    const missing = openIn(basics);
    return (
      <div className="mx-auto max-w-2xl" data-skip>
        <h1 ref={top} tabIndex={-1} className="font-display text-3xl font-bold text-ink outline-none">
          {t("quick.skip.title")}
        </h1>
        <p className="mt-1 text-muted">{t("quick.skip.lead")}</p>
        <form
          className="fk-slide mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (missing.length) setMarked(true);
            else void skipNow();
          }}
        >
          {basics.map((id) => (
            <Card key={id} className={`p-5 ${marked && missing.includes(id) ? "ring-4 ring-sun" : ""}`}>
              <Question q={Q_BY_ID[id]} answers={answers} set={set} childId={childId} />
              {marked && missing.includes(id) && <p className="mt-3 text-sm font-bold text-ink">{t("intake.answerThis")}</p>}
            </Card>
          ))}
          <FormError>{act.error}</FormError>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" pending={act.pending} variant={missing.length ? "soft" : "primary"}>
              {t("quick.skip.go")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setMarked(false);
                setSkipping(false);
              }}
            >
              {t("quick.skip.back")}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 ref={top} tabIndex={-1} className="font-display text-3xl font-bold text-ink outline-none">
        {t("quick.title")}
      </h1>
      <p className="mt-1 text-muted">{t("quick.lead")}</p>
      <div className="mt-4 flex gap-1" aria-hidden>
        {screens.map((s, i) => (
          <span key={key(s)} className={`h-1.5 flex-1 rounded-full ${i <= pos ? "bg-primary" : "bg-line"}`} />
        ))}
      </div>
      <p className="mt-2 text-sm font-bold text-muted">{t("quick.step", { n: pos + 1, total: screens.length })}</p>

      {screen[0] === CONSENT ? (
        <Card className="fk-slide mt-4 space-y-4 p-5" key={CONSENT}>
          <ShieldCheck className="size-8 text-primary" aria-hidden />
          <p className="text-ink">{t("intake.health.lead")}</p>
          <p className="text-sm text-muted">{t("intake.health.points")}</p>
          <PrivacyLink />
          <FormError>{act.error}</FormError>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" onClick={() => go(screens[pos - 1])}>{t("intake.back")}</Button>
            <Button size="lg" pending={act.pending} onClick={() => act.run(agree)}>
              {t("intake.health.yes")}
            </Button>
          </div>
        </Card>
      ) : (
        <form
          key={key(screen)}
          className="fk-slide mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (open.length) setMarked(true);
            else next();
          }}
        >
          {Q_BY_ID[screen[0]].controls ? (
            <QuickCheck questions={screen.map((id) => Q_BY_ID[id])} answers={answers} set={set} marked={marked ? new Set(open) : new Set()} />
          ) : (
            <Card className={`p-5 ${marked && open.length ? "ring-4 ring-sun" : ""}`}>
              <Question q={Q_BY_ID[screen[0]]} answers={answers} set={set} childId={childId} />
              {screen[0] === "A1" && <p className="mt-2 text-xs text-muted">{t("intake.A1.nickname")}</p>}
              {marked && open.length > 0 && <p className="mt-3 text-sm font-bold text-ink">{t("intake.answerThis")}</p>}
            </Card>
          )}
          <FormError>{act.error}</FormError>
          <div className="flex flex-wrap items-center gap-3">
            {pos > 0 && (
              <Button variant="ghost" onClick={() => go(screens[pos - 1])}>
                {t("intake.back")}
              </Button>
            )}
            <Button type="submit" size="lg" pending={act.pending} variant={open.length ? "soft" : "primary"}>
              {last ? t("quick.finish") : t("intake.next")}
            </Button>
            {childId && (
              <Button variant="ghost" onClick={() => act.run(async () => { await api.saveAnswers(childId, round, valid(screen)); router.push("/parent"); })}>
                {t("intake.later")}
              </Button>
            )}
          </div>
        </form>
      )}
      {!(childId && sel.roadmap(db, childId)) && (
        // On a phone the link alone: with the words before it, it was behind the menu on the smallest ones.
        <p className="mt-2 text-center text-sm text-muted sm:mt-6">
          <span className="max-sm:hidden">{t("quick.skip.d")} </span>
          <button type="button" className="min-h-11 px-1 font-bold text-primary underline underline-offset-4 disabled:opacity-60" disabled={act.pending} onClick={skip}>
            {t("quick.skip")}
          </button>
        </p>
      )}
    </div>
  );
}
