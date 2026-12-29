"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Check, Play } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { CloudySoft } from "@/components/CloudySoft";
import { HomeLink } from "@/components/HomeLink";
import { Button, LinkButton, useAction } from "@/components/ui";
import { Needs, PageSpinner } from "@/components/Waiting";
import { api, sel, useDb } from "@/lib/api";
import { unlockAudio } from "@/lib/audio";
import { PLANNED_KEY, runQuery, skippedToday, skipToday } from "@/lib/dayRun";
import { useLang, useT } from "@/lib/i18n";
import type { Child, Feeling, TaskDone } from "@/lib/types";
import { isChecked } from "./Checked";
import { ExercisePlayer } from "./ExercisePlayer";
import { goDay } from "./goDay";

/**
 * B233 (parents found the pages hard): "Start the day" opens this and nothing else is needed. One thing on the screen
 * at a time: each exercise, the touch check once, then the phone goes to the child and the games follow one another
 * (ChildMode `run`). No menu here; Home leads out, and "Continue the day" comes back to the same place.
 */
export function GuidedDay({ child }: { child: Child }) {
  const db = useDb();
  return (
    <Needs childId={child.id} parts={["plan", "access"]}>
      {sel.pending(db, "family", "family-plan") ? <PageSpinner /> : <Steps child={child} />}
    </Needs>
  );
}

function Steps({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  const router = useRouter();
  const [lang] = useLang();
  const [skip, setSkip] = useState(() => skippedToday(child.id));
  const [rate, setRate] = useState<TaskDone | null>(null); // the exercise just done: how did it go?
  const day = goDay(db, child.id);
  const home = !day; // paused, finished or not begun: the home page says which

  const exercises = day?.d.exercises ?? [];
  // B236: an exercise without a video to watch is passed over (once it is known which videos there are).
  const known = sel.parts(db, "family", ["videos-approved"]) === "here";
  const noVideo = (id: string) => {
    const v = sel.video(db, id);
    return known && !(v && isChecked(v, lang));
  };
  const at = exercises.findIndex((e, i) => !day!.items[i] && !skip.includes(e.videoId) && !noVideo(e.videoId));
  const watch = exercises.filter((e) => !noVideo(e.videoId));
  const games = day ? day.d.games.map((g, index) => ({ kind: g.kind, index })).filter((g) => !day.items[exercises.length + g.index]) : [];
  const check = !!day && !rate && at < 0 && games.length > 0 && !sel.accessSettings(db, child.id) && !skip.includes("check");
  useEffect(() => {
    if (home) router.replace("/parent");
    else if (check) router.replace(`/play/check?child=${child.id}&day=1`);
  }, [home, check, child.id, router]);

  if (!day || check) return <PageSpinner />;
  if (rate) return <HowWasIt child={child} done={rate} onNext={() => setRate(null)} />;
  if (at >= 0) {
    const { videoId } = exercises[at];
    return (
      <Exercise
        key={videoId}
        child={child}
        day={day.on}
        videoId={videoId}
        n={watch.indexOf(exercises[at]) + 1}
        all={watch.length}
        onDone={setRate}
        onSkip={() => {
          skipToday(child.id, videoId);
          setSkip([...skip, videoId]);
        }}
      />
    );
  }
  if (games.length) return <GiveThePhone child={child} run={{ day: day.on, date: day.today, games }} />;
  return (
    <Screen title={t("day.over")} text={t("day.over.d")}>
      <LinkButton href="/parent" size="lg" className="w-full">
        {t("day.over.home")}
      </LinkButton>
    </Screen>
  );
}

/** Not higher than the window leaves (B250): "We did it" stays in sight. A video plays in full screen anyway. */
const PICTURE = "mx-auto w-full max-w-[clamp(15rem,calc((100dvh-24rem)*16/9),36rem)] rounded-fk";

function Exercise({ child, day, videoId, n, all, onDone, onSkip }: { child: Child; day: number; videoId: string; n: number; all: number; onDone: (d: TaskDone) => void; onSkip: () => void }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const done = useAction(api.markDone);
  const video = sel.video(db, videoId);
  // Only a physio-approved version is ever shown (rule 3).
  const approved = !!video && isChecked(video, lang);
  const asking = sel.pending(db, "family", "videos-approved");
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4">
      <p className="text-center text-sm font-bold text-muted">{t("day.step.exercise", { n, all })}</p>
      <h1 className="text-center text-2xl font-extrabold text-ink [text-wrap:balance] sm:text-3xl">{video?.title[lang]}</h1>
      {approved ? (
        <ExercisePlayer key={lang} video={video} className={PICTURE} />
      ) : (
        <p className={`grid aspect-video place-items-center bg-surface-2 p-4 text-center font-bold text-muted ${PICTURE}`}>{asking ? "" : t("today.videoSoon")}</p>
      )}
      <p className="text-center text-muted">
        {t("day.step.watch")} {video?.tool && t("plan.tool", { tool: t(`tool.${video.tool}`) })}
      </p>
      <Button
        size="lg"
        className="w-full"
        pending={done.pending}
        onClick={async () => {
          const d = await done.run(child.id, day, videoId);
          if (d) onDone(d);
        }}
      >
        <Check className="size-5" aria-hidden /> {t("day.didIt")}
      </Button>
      <Button variant="ghost" className="self-center" onClick={onSkip}>
        {t("day.step.skip")}
      </Button>
      {done.error && <p role="alert" className="text-center text-sm font-semibold text-primary">{done.error}</p>}
    </section>
  );
}

const FEELINGS: Feeling[] = ["easy", "ok", "hard"];
/** One tap (spec §8): two "hard" in a row make this exercise easier, two "easy" harder. */
function HowWasIt({ child, done, onNext }: { child: Child; done: TaskDone; onNext: () => void }) {
  const t = useT();
  const rate = useAction(api.rateDone);
  return (
    <Screen title={t("today.howWasIt")}>
      <div className="flex w-full flex-col gap-3">
        {FEELINGS.map((f) => (
          <Button
            key={f}
            size="lg"
            variant="outline"
            className="w-full"
            disabled={rate.pending}
            onClick={async () => {
              await rate.run(child.id, done.id, f);
              onNext();
            }}
          >
            {t(`today.feeling.${f}`)}
          </Button>
        ))}
      </div>
    </Screen>
  );
}

function GiveThePhone({ child, run }: { child: Child; run: Parameters<typeof runQuery>[0] }) {
  const t = useT();
  const router = useRouter();
  const start = useAction(api.startChildMode);
  const play = async () => {
    unlockAudio(); // the parent's tap lets the child's games speak at once
    sessionStorage.setItem(PLANNED_KEY, runQuery(run));
    if ((await start.run(child.id)) !== undefined) router.push("/play");
    else sessionStorage.removeItem(PLANNED_KEY);
  };
  return (
    <Screen title={t("day.games", { name: child.name })} text={t("day.games.d", { name: child.name })}>
      <Button size="lg" className="w-full" pending={start.pending} onClick={play}>
        <Play className="size-5" aria-hidden /> {t("parent.home.play")}
      </Button>
      {start.error && (
        <p role="alert" className="text-sm font-semibold text-primary">
          {start.error}{" "}
          <Link href={`/parent/child/${child.id}#privacy`} className="underline">
            {t("common.openPrivacy")}
          </Link>
        </p>
      )}
    </Screen>
  );
}

function Screen({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 text-center">
      <span className="w-44" aria-hidden>
        <CloudySoft face="glad" />
      </span>
      <h1 className="text-3xl font-extrabold text-ink [text-wrap:balance]">{title}</h1>
      {text && <p className="text-lg text-muted">{text}</p>}
      {children}
    </section>
  );
}

/** The day has no menu: the logo, and Home. */
export function DayFrame({ children }: { children: ReactNode }) {
  return (
    <div className="fk-dawn flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-xl items-center justify-between p-4">
        <Logo href="/parent" small />
        <HomeLink />
      </header>
      <main className="flex flex-1 flex-col px-4 pb-10 short:pb-4">{children}</main>
    </div>
  );
}
