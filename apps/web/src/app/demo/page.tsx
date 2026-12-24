"use client";

import "@/messages/child";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { LangSwitch, Logo } from "@/components/brand";
import { Mascot } from "@/components/Mascot";
import { Chip, LinkButton } from "@/components/ui";
import { LEVEL_BY_ID, LEVELS } from "@/content/levels";
import { ENGINES, type EngineProps } from "@/features/activities/registry";
import { DEMO_PLAY, PlayContext, type PlayCtx } from "@/features/play/context";
import { PlayMotion } from "@/features/activities/anim";
import { SCAN_DEFAULT, useScanning } from "@/features/play/Target";
import { sfx, unlockAudio } from "@/lib/audio";
import { useLang, useT } from "@/lib/i18n";
import { useMounted } from "@/lib/store";
import type { AccessMode, Activity, InteractionEvent, MascotMood } from "@/lib/types";

// "Try a demo" (PRD §9.3 SHOULD): a few real engines, default profile, nothing is stored.
const GAMES = [
  { level: "animals", activity: "animals-listen", key: "g_animals", arch: "A" },
  { level: "colors", activity: "colors-seq", key: "g_colors", arch: "B" },
  { level: "nature", activity: "nature-path", key: "g_path", arch: "C" },
  { level: "nature", activity: "nature-scene", key: "g_nature", arch: "D" },
  { level: "animals", activity: "animals-puzzle", key: "g_puzzle", arch: "E" },
  { level: "fruits", activity: "fruits-same", key: "g_fruits", arch: "A" },
] as const;

/** Hold-to-choose time in the dwell demo. */
const DEMO_DWELL_MS = 600;

/**
 * `?access=dwell|scan` plays with hold-to-choose or switch scanning (Space moves, Enter chooses), and `?kind=<game>`
 * opens the first game of that kind. Every accepted press and every input event is kept in `window.fkInput`, so the
 * input layer can be tested in every game (B13).
 */
function useDemoOptions(): { access: AccessMode; kind: string | null } {
  // The address never changes while the page is open; the server render has no options.
  const search = useSyncExternalStore(noSubscribe, () => window.location.search, () => "");
  const q = new URLSearchParams(search);
  const access = q.get("access");
  return { access: access === "dwell" || access === "scan" ? access : "touch", kind: q.get("kind") };
}
const noSubscribe = () => () => {};

declare global {
  interface Window {
    fkInput?: { accepts: InteractionEvent["pointerType"][]; events: string[] };
  }
}

export default function DemoPage() {
  const [lang] = useLang();
  const t = useT();
  const [game, setGame] = useState(0);
  const [run, setRun] = useState(0);
  const [finished, setFinished] = useState(false);
  const [mood, setMood] = useState<{ m: MascotMood; n: number }>({ m: "wave", n: 0 });
  const options = useDemoOptions();
  // Only in the browser: a game picks its pictures by chance, so one drawn on the server too was thrown away and drawn
  // again, and a quick first touch got lost (B229).
  const mounted = useMounted();
  const engineRoot = useRef<HTMLDivElement>(null);
  const g = GAMES[game];
  const ofKind = options.kind ? LEVELS.flatMap((l) => l.activities.map((a) => ({ level: l.id, a }))).find((x) => x.a.kind === options.kind) : undefined;
  const activity: Activity = ofKind?.a ?? LEVEL_BY_ID[g.level].activities.find((a) => a.id === g.activity)!;
  const levelId = ofKind?.level ?? g.level;
  const Engine = ENGINES[activity.kind] as ComponentType<EngineProps>;
  useScanning(options.access === "scan", engineRoot, { ...SCAN_DEFAULT, mode: "step", lang });

  useEffect(() => {
    if (mood.m === "calm" || mood.m === "celebrate") return;
    const id = setTimeout(() => setMood((x) => ({ ...x, m: "calm" })), 1800);
    return () => clearTimeout(id);
  }, [mood]);

  const ctx: PlayCtx = useMemo(
    () => ({
      ...DEMO_PLAY,
      access: options.access,
      profile: options.access === "dwell" ? { ...DEMO_PLAY.profile, dwellMs: DEMO_DWELL_MS } : DEMO_PLAY.profile,
      learnLang: lang,
      uiLang: lang,
      levelId,
      activityId: activity.id,
      emit: (e) => (window.fkInput ??= { accepts: [], events: [] }).events.push(e.type),
      onAccept: (how) => (window.fkInput ??= { accepts: [], events: [] }).accepts.push(how),
      react: (k) => {
        sfx(k === "success" ? "success" : "soft");
        setMood((x) => ({ m: k === "success" ? "happy" : "curious", n: x.n + 1 }));
      },
    }),
    [lang, levelId, activity.id, options.access],
  );

  const choose = (i: number) => {
    setGame(i);
    setFinished(false);
    setRun((r) => r + 1);
    setMood((x) => ({ m: "wave", n: x.n + 1 }));
  };

  return (
    <div className="min-h-dvh bg-bg" onPointerDownCapture={unlockAudio}>
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4">
        <Logo />
        <div className="ml-auto flex items-center gap-2">
          <LangSwitch compact />
          <LinkButton href="/signup" size="sm">
            {t("nav.signup")}
          </LinkButton>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16">
        <div className="mb-5 text-center">
          <h1 className="text-3xl font-extrabold text-ink sm:text-4xl">{t("act.demo.title")}</h1>
          <p className="mt-2 text-muted">{t("act.demo.subtitle")}</p>
        </div>

        <nav aria-label={t("act.demo.pick")} className="mb-5 flex gap-3 overflow-x-auto pb-2">
          {GAMES.map((x, i) => (
            <button
              key={x.activity}
              type="button"
              onClick={() => choose(i)}
              aria-pressed={i === game}
              className={`flex min-h-20 min-w-44 shrink-0 items-center gap-3 rounded-fk border-2 px-4 py-3 text-left transition ${
                i === game ? "border-primary bg-surface shadow-soft" : "border-transparent bg-surface/60 hover:bg-surface"
              }`}
            >
              <span className="text-3xl" aria-hidden>
                {LEVEL_BY_ID[x.level].emoji}
              </span>
              <span>
                <span className="block font-extrabold text-ink">{t(`act.demo.${x.key}`)}</span>
                <span className="block text-xs font-bold text-muted">
                  {x.arch} · {t(`act.arch.${x.arch}`)}
                </span>
              </span>
            </button>
          ))}
        </nav>

        <div className="relative" ref={engineRoot}>
          <PlayContext.Provider value={ctx}>
            <PlayMotion>
            {finished ? (
              <section className="flex min-h-[480px] flex-col items-center justify-center gap-4 rounded-fk-lg border border-line bg-surface p-8 text-center shadow-soft">
                <Mascot mood="celebrate" size={200} />
                <h2 className="text-3xl font-extrabold text-ink">{t("act.demo.finished")}</h2>
                <p className="max-w-md text-muted">{t("act.demo.finished_sub")}</p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => choose((game + 1) % GAMES.length)} className="h-14 rounded-full bg-tint px-8 text-lg font-extrabold text-ink hover:bg-tint-2">
                    {t("act.demo.again")}
                  </button>
                  <LinkButton href="/signup" size="lg">
                    {t("nav.signup")}
                  </LinkButton>
                </div>
              </section>
            ) : !mounted ? (
              <div className="min-h-[480px] rounded-fk-lg border border-line bg-surface shadow-soft" />
            ) : (
              <Engine
                key={`${game}-${run}-${lang}`}
                activity={activity}
                onDone={() => {
                  sfx("chime");
                  setFinished(true);
                  setMood((x) => ({ m: "celebrate", n: x.n + 1 }));
                }}
              />
            )}
            </PlayMotion>
          </PlayContext.Provider>
          {!finished && (
            <div className="pointer-events-none absolute -bottom-4 -left-2 hidden md:block">
              <Mascot mood={mood.m} size={120} />
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-center gap-2 text-center text-sm text-muted">
          <Chip tone="teal">✦</Chip>
          {t("act.demo.adapts")}
        </div>
      </main>
    </div>
  );
}
