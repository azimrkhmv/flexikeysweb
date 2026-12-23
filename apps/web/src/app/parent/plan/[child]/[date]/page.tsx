"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, Play } from "lucide-react";
import { BlockBoundary } from "@/components/BlockError";
import { Needs } from "@/components/Waiting";
import { Avatar, Button, Card, Chip, Empty, LinkButton, useAction } from "@/components/ui";
import { gamesOnlyKey } from "@/features/intake/PlanTab";
import { ExerciseItem } from "@/features/parent/Today";
import { ProLock } from "@/features/parent/ProLock";
import { TilePicture } from "@/features/parent/PlanTiles";
import { PLANNED_KEY } from "@/features/play/ChildMode";
import { api, sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { fmtPlanDay } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import type { Child, Roadmap } from "@/lib/types";

/**
 * B128 (founders' test 29 Nov 2026): one day of the plan. Its exercises and games in the plan's order (the engine
 * puts a day's exercises first, then its games), each ready to do: an exercise plays its video here, a game opens in
 * child mode and comes back here with a tick. Every day may be opened and tried; ticks count only once its day has
 * come (the server answers not_yet before). No scores, no percentages (rule 1).
 */
export default function DayPage() {
  const t = useT();
  const db = useDb();
  const { child: childId, date } = useParams<{ child: string; date: string }>();
  const me = sel.me(db);
  const child = sel.child(db, childId);
  const plan = child ? sel.roadmap(db, child.id) : null;
  const day = plan ? sel.planDates(db, child!.id).indexOf(date) : -1;
  const back = (
    <Link href={`/parent/plan#plan-${childId}`} className="fk-crumb mb-4 inline-flex items-center gap-1 text-sm font-bold text-muted hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden /> {t("day.back")}
    </Link>
  );
  if (child && sel.parts(db, child.id, ["plan"]) !== "here")
    return (
      <>
        {back}
        <Needs childId={child.id} parts={["plan"]}>{null}</Needs>
      </>
    );
  if (!me || !child || !plan || day < 0 || !plan.days[day])
    return (
      <>
        {back}
        <Empty>{t(child && plan ? "day.notInPlan" : "err.not_found")}</Empty>
      </>
    );
  const free = sel.freeDays(db, child.id);
  return (
    <>
      {back}
      <BlockBoundary>{free !== null && day >= free ? <ProLock text={t("plans.lock.weeks")} /> : <Day child={child} plan={plan} day={day} date={date} />}</BlockBoundary>
    </>
  );
}

type Item = { kind: "exercise"; videoId: string } | { kind: "game"; game: string; minutes: number; index: number };

function Day({ child, plan, day, date }: { child: Child; plan: Roadmap; day: number; date: string }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const router = useRouter();
  const start = useAction(api.startChildMode);
  const today = localDate();
  const canTick = date <= today;
  const d = plan.days[day];
  const items: Item[] = [
    ...d.exercises.map((e) => ({ kind: "exercise" as const, videoId: e.videoId })),
    ...d.games.map((g, index) => ({ kind: "game" as const, game: g.kind, minutes: g.minutes, index })),
  ];
  const gamesMin = d.games.reduce((s, g) => s + g.minutes, 0);
  const total = gamesMin + (d.exercises.length ? gamesMin : 0); // the plan gives exercises as much time as games
  const tasks = sel.tasksDone(db, child.id);
  const games = sel.gamesDone(db, child.id);
  const isDone = (i: Item) =>
    i.kind === "exercise" ? tasks.some((x) => x.day === day && x.videoId === i.videoId) : games.some((x) => x.day === day && x.index === i.index);
  const next = items.find((i) => !isDone(i));
  const anchor = (i: Item) => (i.kind === "exercise" ? `ex-${i.videoId}` : `game-${i.index}`);

  const play = async (game: string, index: number) => {
    const query = `game=${encodeURIComponent(game)}&day=${day}&i=${index}&date=${date}`;
    sessionStorage.setItem(PLANNED_KEY, query); // in case the shell's own move to /play wins (see app/play/page.tsx)
    if ((await start.run(child.id)) !== undefined) router.push(`/play?${query}`);
    else sessionStorage.removeItem(PLANNED_KEY);
  };
  const go = (i: Item) => {
    if (i.kind === "game") return void play(i.game, i.index);
    const el = document.getElementById(anchor(i));
    el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  };

  return (
    <div className="space-y-6">
      <div className="fk-top flex flex-wrap items-center gap-4">
        <Avatar emoji={child.avatar} size={56} tone="lavender" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold text-ink sm:text-3xl">
            {fmtPlanDay(date, lang)} {date === today && <Chip tone="teal" className="fk-chip-today">{t("plan.today")}</Chip>}
          </h1>
          <p className="text-muted">
            {child.name} · {t("day.total", { n: total })}
          </p>
        </div>
        {next ? (
          <Button size="lg" pending={start.pending} onClick={() => go(next)}>
            <Play className="size-5" aria-hidden /> {t(items.some(isDone) ? "day.continue" : "day.start")}
          </Button>
        ) : (
          <Chip tone="leaf">
            <Check className="size-3.5" aria-hidden /> {t("day.allDone")}
          </Chip>
        )}
      </div>
      {!canTick && <p className="rounded-2xl bg-tint px-4 py-3 text-sm font-semibold text-ink">{t("day.future")}</p>}
      {start.error && (
        <p role="alert" className="text-sm font-semibold text-primary">
          {start.error}
        </p>
      )}

      {d.exercises.length === 0 && (
        <Needs childId={child.id} parts={["consents", "answers"]}>
          <NoExercises child={child} plan={plan} />
        </Needs>
      )}

      {/* B140 (Update 5 spec 5): the plan's tiles, bigger; one per row on phones. */}
      <ol className="grid gap-4 md:grid-cols-2">
        {items.map((i, n) => {
          if (i.kind === "exercise") {
            const v = sel.video(db, i.videoId);
            return v && <ExerciseItem key={anchor(i)} id={anchor(i)} child={child} day={day} video={v} canTick={canTick} doneLabel={t("day.didIt")} tile />;
          }
          const done = isDone(i);
          return (
            <li key={anchor(i)} id={anchor(i)} tabIndex={-1} className="fk-tile big scroll-mt-24">
              <TilePicture game={i.game} n={n} big />
              <span className="fk-tile-kind">{t("plan.tile.game")}</span>
              <p className="min-w-0">
                <span className="block break-words text-lg font-extrabold text-ink">{t(`game.${i.game}`)}</span>
                <span className="block text-sm font-semibold text-muted">{t("plan.minutes", { n: i.minutes })}</span>
              </p>
              <div className="mt-auto flex flex-wrap items-center gap-3">
                <Button size="lg" variant={done ? "soft" : "primary"} pending={start.pending} onClick={() => void play(i.game, i.index)}>
                  <Play className="size-5" aria-hidden /> {t("parent.home.play")}
                </Button>
                {done && (
                  <Chip tone="leaf">
                    <Check className="size-3.5" aria-hidden /> {t("today.isDone")}
                  </Chip>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** B128: a day without exercises says why, from the real reason: a doctor's hold (or no health consent), or no
 * physio-approved video yet. A plan that is games and My Voice by design (autism only) needs no card. */
function NoExercises({ child, plan }: { child: Child; plan: Roadmap }) {
  const t = useT();
  const db = useDb();
  const router = useRouter();
  const reintake = useAction(api.startReintake);
  const answers = `/parent/children/new?child=${child.id}&at=health`;
  if (plan.exercisesAllowed)
    return (
      <Card className="p-5">
        <p className="text-ink">{t("day.why.videos")}</p>
      </Card>
    );
  const why = gamesOnlyKey(db, child.id, "plan.why");
  if (why === "plan.why.autism") return null;
  if (why === "plan.why.gamesOnly")
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="min-w-0 flex-1 text-ink">{t(why)}</p>
        <LinkButton href={`/parent/child/${child.id}#privacy`} variant="outline">
          {t("common.openPrivacy")}
        </LinkButton>
      </Card>
    );
  if (why === "plan.why.again")
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="min-w-0 flex-1 text-ink">{t(why)}</p>
        <LinkButton href={answers} variant="outline">
          {t("child.finish.continue")}
        </LinkButton>
      </Card>
    );
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <p className="min-w-0 flex-1 text-ink">{t("day.why.safety")}</p>
      <Button
        variant="outline"
        pending={reintake.pending}
        onClick={async () => {
          // A finished round: a new one, filled in from the last answers (as "Update answers" on the plan does).
          if (plan.quick || (await reintake.run(child.id)) !== undefined) router.push(answers);
        }}
      >
        {t("day.why.update")}
      </Button>
      {reintake.error && (
        <p role="alert" className="w-full text-sm font-semibold text-primary">
          {reintake.error}
        </p>
      )}
    </Card>
  );
}
