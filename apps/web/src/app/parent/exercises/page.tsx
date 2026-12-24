"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { Avatar, PageHeader, useAction } from "@/components/ui";
import { BlockSkeleton, Needs } from "@/components/Waiting";
import { SLOTS } from "@/content/exercises";
import { FormError } from "@/features/auth/parts";
import { CheckedBySpecialist, isChecked } from "@/features/parent/Checked";
import { gamesOnlyKey, HealthAgain } from "@/features/intake/PlanTab";
import { api, sel, useDb } from "@/lib/api";
import { useTitleIsle } from "@/components/islandsLook";
import { useLang, useT } from "@/lib/i18n";
import type { ExerciseVideo } from "@/lib/types";

// B106 (Warm Hills spec §7): one card per exercise. B146 (Bekzod, 1 Dec 2026): only the exercises whose video the
// physiotherapist has approved in this language (product rule 3) are listed, each "Checked by a specialist"; the
// others are not shown at all. The child's plan comes first ("In the plan"), then the spec's seven slots, then the
// rest. Play opens the video full screen straight away.

export default function Exercises() {
  const isle = useTitleIsle();
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const me = sel.me(db);
  const kids = me ? sel.childrenOf(db, me.id) : [];
  const [picked, setPicked] = useState<string | null>(null);
  const child = kids.find((c) => c.id === picked) ?? kids[0];
  const plan = child ? sel.roadmap(db, child.id) : null;
  const inPlan = new Set(plan?.days.flatMap((d) => d.exercises.map((e) => e.videoId)) ?? []);
  const rank = (v: ExerciseVideo) => (inPlan.has(v.id) ? 0 : (SLOTS as readonly string[]).includes(v.id) ? 1 : 2);
  const slotAt = (v: ExerciseVideo) => (SLOTS as readonly string[]).indexOf(v.id);
  // B146: only what can be played now, in this language. With none, one line says so.
  const list = sel
    .videos(db)
    .filter((v) => isChecked(v, lang))
    .map((v, k) => ({ v, k }))
    .sort((a, b) => rank(a.v) - rank(b.v) || (rank(a.v) === 1 ? slotAt(a.v) - slotAt(b.v) : a.k - b.k))
    .map(({ v }) => v);

  return (
    <>
      <PageHeader art={isle} title={t("exercises.title")} subtitle={<span className="block max-w-[58ch]">{t("exercises.subtitle")}</span>} />
      {kids.length > 1 && (
        <div className="mb-5 flex gap-2 overflow-x-auto p-1" role="radiogroup" aria-label={t("parent.ai.child")}>
          {kids.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={c.id === child?.id}
              onClick={() => setPicked(c.id)}
              className={`flex shrink-0 items-center gap-3 rounded-2xl p-3 text-left font-bold transition ${c.id === child?.id ? "bg-surface shadow-soft ring-2 ring-primary" : "hover:bg-surface/70"}`}
            >
              <Avatar emoji={c.avatar} size={40} tone="lavender" /> {c.name}
            </button>
          ))}
        </div>
      )}
      {/* B186: the exercises are away because the health questions wait to be answered again. */}
      {child && (
        <div className="mb-5 empty:hidden">
          <HealthAgain child={child} />
        </div>
      )}
      {/* B129: a doctor's hold on this child: one line, the same as on the day page. */}
      {child && plan && !plan.exercisesAllowed && sel.parts(db, child.id, ["answers", "consents"]) === "here" && gamesOnlyKey(db, child.id, "plan.why") === "plan.why.held" && (
        <p role="note" className="mb-5 rounded-2xl bg-sun-soft px-4 py-3 text-sm font-semibold text-ink">
          {t("day.why.safety")}
        </p>
      )}
      {/* B169: the plan decides the order, so the cards wait for it and do not jump. */}
      {child && sel.pending(db, child.id, "plan") ? (
        <BlockSkeleton />
      ) : (
        <Needs childId="family" parts={["videos-approved"]}>
          {list.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((v) => (
                <ExerciseCard key={`${v.id}-${lang}`} video={v} inPlan={inPlan.has(v.id)} />
              ))}
            </ul>
          ) : (
            <p className="fk-card p-5 font-semibold text-muted">{t("exercises.none")}</p>
          )}
        </Needs>
      )}
    </>
  );
}

function ExerciseCard({ video, inPlan }: { video: ExerciseVideo; inPlan: boolean }) {
  const t = useT();
  const [lang] = useLang();
  const [url, setUrl] = useState<string | null>(null);
  const watch = useAction(api.watchVideo);
  const title = video.title[lang];
  const box = useRef<HTMLDivElement>(null);
  const play = async () => {
    // B146: full screen at once, while the tap still allows it (the link comes after a server call). Phones without
    // full screen for page parts (iPhone) open the video in their own full-screen player instead (no playsInline).
    const el = box.current;
    if (el && typeof el.requestFullscreen === "function") void el.requestFullscreen().catch(() => undefined);
    const link = await watch.run(video.id, lang);
    if (link) setUrl(link);
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  };

  return (
    <li className="fk-card flex flex-col overflow-hidden">
      <div ref={box} className="relative grid aspect-video place-items-center bg-ink" style={url ? undefined : { background: "linear-gradient(160deg, var(--hill1), var(--hill2))" }}>
        {url ? (
          <video controls autoPlay preload="metadata" src={url} className="size-full bg-ink object-contain" aria-label={title} />
        ) : (
          <button
            type="button"
            onClick={play}
            disabled={watch.pending}
            aria-label={t("exercises.play", { name: title })}
            className="fk-btn-2 grid size-16 place-items-center rounded-full transition hover:scale-105 disabled:opacity-60"
          >
            <Play className="size-7 translate-x-0.5" aria-hidden />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="font-extrabold text-ink">{title}</h2>
        <p className="text-sm text-muted">
          {t(`area.${video.bodyArea}`)} · {t("exercises.minutes")}
        </p>
        <CheckedBySpecialist />
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {inPlan && <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-ink">{t("exercises.inPlan")}</span>}
        </div>
        <FormError>{watch.error}</FormError>
      </div>
    </li>
  );
}
