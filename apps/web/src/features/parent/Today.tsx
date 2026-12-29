"use client";

import { Check, Gamepad2, Pause, Play, Video } from "lucide-react";
import { CheckedBySpecialist, isChecked } from "@/features/parent/Checked";
import { Avatar, Button, Card, Chip, LinkButton, useAction } from "@/components/ui";
import { fmtDate, fmtWeekday } from "@/lib/format";
import { api, sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { dailyQuestionOn } from "@/content/daily";
import { FREE } from "@/content/plans";
import { ExercisePlayer } from "./ExercisePlayer";
import { ProLock } from "./ProLock";
import { BlockError } from "@/components/BlockError";
import { BlockSkeleton, Needs } from "@/components/Waiting";
import { useLang, useT } from "@/lib/i18n";
import {  } from "@/lib/translate";
import type { Child, ExerciseVideo, Feeling } from "@/lib/types";

// Today (spec §10): the first thing a parent sees. Each child's exercises for today, with the video and the Home Kit
// tool, and today's games. One tap marks an exercise done, then an optional easy / OK / hard (spec §8). A sick or
// very tired child: pause today, and the plan moves forward one day. The week view shows done, today and coming
// days; a day not done is never called "missed". No scores, no percentages (rule 1).

const DAY_MS = 86_400_000;
const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY_MS).toISOString().slice(0, 10);

export function Today({ kids }: { kids: Child[] }) {
  const t = useT();
  const db = useDb();
  const reload = useAction(api.reload);
  // B169: a plan still loading keeps its place; one that did not load says so. Only a child known to have none is left out.
  const state = (id: string) => sel.parts(db, id, ["plan"]);
  const withPlan = kids.filter((child) => state(child.id) !== "here" || sel.roadmap(db, child.id));
  if (withPlan.length === 0) return null;
  return (
    <section aria-labelledby="today-title" className="mb-6 space-y-4">
      <h2 id="today-title" className="text-lg font-extrabold text-ink">
        {t("plan.today")}
      </h2>
      {withPlan.map((child) =>
        state(child.id) === "here" ? (
          <ChildToday key={child.id} child={child} />
        ) : state(child.id) === "pending" ? (
          <BlockSkeleton key={child.id} />
        ) : (
          <BlockError key={child.id} onRetry={() => reload.run(child.id, "plan")} />
        ),
      )}
    </section>
  );
}

function ChildToday({ child }: { child: Child }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const plan = sel.roadmap(db, child.id)!;
  const today = localDate();
  const on = sel.planDayOn(db, child.id, today);
  const day = typeof on === "number" ? plan.days[on] : undefined;
  const free = sel.freeDays(db, child.id);
  const locked = typeof on === "number" && free !== null && on >= free; // past Free's first week (A7.2)
  const pause = useAction(api.pauseToday);
  const resume = useAction(api.resumeToday);
  return (
    <Card as="article" className="space-y-4">
      <h3 className="flex items-center gap-3 text-xl font-extrabold">
        <Avatar emoji={child.avatar} size={40} tone="lavender" /> {child.name}
      </h3>
      {on === "paused" ? (
        <div className="space-y-3 rounded-2xl bg-tint p-4">
          <p className="font-bold text-ink">{t("today.paused")}</p>
          <Button variant="outline" size="sm" pending={resume.pending} onClick={() => resume.run(child.id)}>
            {t("today.resume")}
          </Button>
        </div>
      ) : locked ? (
        <ProLock text={t("plans.lock.today")} />
      ) : !day ? (
        <p className="text-muted">
          {today < plan.startDate ? t("today.notYet", { date: fmtDate(plan.startDate, lang) }) : t("today.finished")}
        </p>
      ) : (
        <>
          {day.exercises.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-muted">{t("plan.exercises")}</p>
              <ul className="grid gap-3 md:grid-cols-2">
                {day.exercises.map((e) => {
                  const v = sel.video(db, e.videoId);
                  return v && <ExerciseItem key={e.videoId} child={child} day={on as number} video={v} />;
                })}
              </ul>
            </div>
          )}
          <div>
            <p className="mb-2 text-xs font-bold uppercase text-muted">{t("plan.games")}</p>
            <ul className="flex flex-wrap gap-2">
              {day.games.map((g, k) => (
                <li key={k}>
                  <Chip tone="leaf">
                    <Gamepad2 className="size-3.5" aria-hidden /> {t(`game.${g.kind}`)} · {t("plan.minutes", { n: g.minutes })}
                  </Chip>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <LinkButton href="/play" size="md">
                <Play className="size-4" aria-hidden /> {t("parent.home.play")}
              </LinkButton>
              <Button variant="ghost" pending={pause.pending} onClick={() => pause.run(child.id)}>
                <Pause className="size-4" aria-hidden /> {t("today.pause")}
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted">{t("today.pause.d")}</p>
          </div>
        </>
      )}
      {(pause.error ?? resume.error) && <p role="alert" className="text-sm font-semibold text-primary">{pause.error ?? resume.error}</p>}
      {on !== null && (
        <Needs childId={child.id} parts={["daily"]}>
          <DailyQuestion child={child} today={today} />
        </Needs>
      )}
      <Week child={child} today={today} />
    </Card>
  );
}

/** One short question a day (spec §10); the parent may skip it or change the answer today. */
function DailyQuestion({ child, today }: { child: Child; today: string }) {
  const t = useT();
  const db = useDb();
  const q = dailyQuestionOn(today);
  const answer = sel.dailyAnswer(db, child.id, today);
  const save = useAction(api.answerDaily);
  return (
    <div role="group" aria-labelledby={`daily-${child.id}`} className="space-y-2 rounded-2xl border border-line p-4">
      <p className="text-xs font-bold uppercase text-muted">{t("daily.title")}</p>
      <p id={`daily-${child.id}`} className="font-bold text-ink">
        {t(`daily.${q.id}`)}
      </p>
      <div className="flex flex-wrap gap-2">
        {([2, 1, 0] as const).map((v) => (
          <Button key={v} size="sm" variant={answer?.value === v ? "soft" : "outline"} aria-pressed={answer?.value === v} onClick={() => save.run(child.id, q.id, v)}>
            {t(`intake.ability.${v}`)}
          </Button>
        ))}
      </div>
      {answer && <p className="text-sm text-muted">{t("daily.thanks")}</p>}
      {save.error && <p role="alert" className="text-sm font-semibold text-primary">{save.error}</p>}
    </div>
  );
}

/** Monday to Sunday of this week: done, paused, today and coming days. Past days not done get no label. */
function Week({ child, today }: { child: Child; today: string }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const monday = addDays(today, -((new Date(Date.parse(today)).getUTCDay() + 6) % 7));
  const done = new Set(sel.tasksDone(db, child.id).map((d) => d.day));
  return (
    <ol aria-label={t("today.week")} className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: 7 }, (_, k) => {
        const date = addDays(monday, k);
        const on = sel.planDayOn(db, child.id, date);
        const status =
          on === "paused" ? "paused" : on === null ? null : done.has(on) ? "done" : date === today ? "today" : date > today ? "coming" : null;
        return (
          <li
            key={date}
            className={`flex flex-col items-center gap-1 rounded-xl border px-0.5 py-2 text-center text-xs sm:p-2 ${date === today ? "border-primary ring-2 ring-primary" : "border-line"} ${status === "done" ? "bg-primary-soft" : status === "paused" ? "bg-tint" : ""}`}
          >
            <span className="font-bold text-ink max-sm:w-min">{fmtWeekday(date, lang)}</span>
            {/* B248: a phone has room for a sign only ("Впереди" ran over the next days); the word is for a screen reader. */}
            {status && (
              <span className="text-muted">
                {status === "done" ? (
                  <Check className="mx-auto size-4 text-ink" aria-hidden />
                ) : status === "paused" ? (
                  <Pause className="mx-auto size-4 text-ink sm:hidden" aria-hidden />
                ) : (
                  <span aria-hidden className={`mx-auto my-1 block size-2 rounded-full sm:hidden ${status === "today" ? "bg-primary" : "border border-current"}`} />
                )}
                <span className="sr-only sm:not-sr-only">{t(`today.week.${status}`)}</span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const FEELINGS: Feeling[] = ["easy", "ok", "hard"];

/** Optional (spec §8): film the child doing this exercise for their therapist. Only with the movement-videos
 * consent; never analysed by AI; the parent can remove it at any time. */
function FeedbackClip({ child, exerciseId }: { child: Child; exerciseId: string }) {
  const t = useT();
  const db = useDb();
  const add = useAction(api.addFeedbackClip);
  const remove = useAction(api.removeFeedbackClip);
  if (sel.parts(db, child.id, ["consents", "clips"]) !== "here" || !sel.hasConsent(db, child.id, "movement_videos")) return null;
  if (!FREE.therapistSharing && !sel.isPro(db, child.id)) return <p className="text-xs text-muted">{t("plans.lock.clip")}</p>;
  const mine = sel.feedbackClips(db, child.id).filter((c) => c.exerciseId === exerciseId);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {mine.map((c) => (
        <span key={c.id} className="inline-flex items-center gap-2">
          <Chip tone="teal">
            <Video className="size-3.5" aria-hidden /> {t("today.clip.sent")}
          </Chip>
          <Button size="sm" variant="ghost" pending={remove.pending} onClick={() => remove.run(child.id, c.id)}>
            {t("today.clip.remove")}
          </Button>
        </span>
      ))}
      {mine.length === 0 && (
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-line px-3 text-sm font-bold text-muted hover:bg-surface-2">
          <input
            type="file"
            accept="video/*"
            capture="environment"
            className="sr-only"
            aria-label={t("today.clip.add")}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) await add.run(child.id, exerciseId, f);
            }}
          />
          <Video className="size-4" aria-hidden /> {t("today.clip.add")}
        </label>
      )}
      {(add.error ?? remove.error) && <p role="alert" className="w-full text-sm font-semibold text-primary">{add.error ?? remove.error}</p>}
    </div>
  );
}

/** One exercise with its video. B128: also on the day page, where `canTick` is false for a day still to come and the
 * button says "We did it". */
export function ExerciseItem({ child, day, video, canTick = true, doneLabel, id: anchor, tile }: { child: Child; day: number; video: ExerciseVideo; canTick?: boolean; doneLabel?: string; id?: string; /** B140: the day page's tile look. */ tile?: boolean }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const done = sel.tasksDone(db, child.id).find((d) => d.day === day && d.videoId === video.id);
  const markDone = useAction(api.markDone);
  const rate = useAction(api.rateDone);
  const planned = sel.roadmap(db, child.id)?.days[day]?.exercises.find((e) => e.videoId === video.id)?.level ?? 1;
  const level = sel.exerciseLevel(db, child.id, video.id);
  // Only a physio-approved version is ever shown (rule 3); the plan only holds exercises with one.
  const approved = isChecked(video, lang);
  // Live: which videos are approved comes by its own call; until then no "coming soon" that is not true.
  const asking = sel.pending(db, "family", "videos-approved");
  return (
    <li id={anchor} tabIndex={anchor ? -1 : undefined} className={`scroll-mt-24 overflow-hidden ${tile ? "fk-tile big" : "rounded-2xl border border-line"}`}>
      {approved ? (
        <ExercisePlayer key={lang} video={video} className={tile ? "rounded-[18px]" : ""} />
      ) : asking ? (
        <div className={`aspect-video bg-surface-2 ${tile ? "rounded-[18px]" : ""}`} aria-hidden />
      ) : (
        <div className={`grid aspect-video place-items-center bg-surface-2 text-sm font-bold text-muted ${tile ? "rounded-[18px]" : ""}`}>
          <span className="flex items-center gap-2">
            <Video className="size-5" aria-hidden /> {t("today.videoSoon")}
          </span>
        </div>
      )}
      <div className={tile ? "space-y-1 pt-1" : "space-y-1 p-3"}>
        {tile && <span className="fk-tile-kind">{t("plan.tile.video")}</span>}
        <p className="font-extrabold text-ink">{video.title[lang]}</p>
        {video.tool && <p className="text-sm text-muted">{t("plan.tool", { tool: t(`tool.${video.tool}`) })}</p>}
        {approved && <CheckedBySpecialist />}
        {!done ? (
          canTick && (
            <Button className="mt-2" pending={markDone.pending} onClick={() => markDone.run(child.id, day, video.id)}>
              <Check className="size-4" aria-hidden /> {doneLabel ?? t("today.done")}
            </Button>
          )
        ) : (
          <div className="space-y-2 pt-1">
            <Chip tone="leaf">
              <Check className="size-3.5" aria-hidden /> {t("today.isDone")}
            </Chip>
            <div role="group" aria-label={t("today.howWasIt")} className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">{t("today.howWasIt")}</span>
              {FEELINGS.map((f) => (
                <Button key={f} size="sm" variant={done.feeling === f ? "soft" : "outline"} aria-pressed={done.feeling === f} onClick={() => rate.run(child.id, done.id, f)}>
                  {t(`today.feeling.${f}`)}
                </Button>
              ))}
            </div>
            {level !== planned && <p className="text-sm text-muted">{t(level < planned ? "today.easierNext" : "today.harderNext")}</p>}
            <FeedbackClip child={child} exerciseId={video.id} />
          </div>
        )}
        {(markDone.error ?? rate.error) && <p role="alert" className="text-sm font-semibold text-primary">{markDone.error ?? rate.error}</p>}
      </div>
    </li>
  );
}
