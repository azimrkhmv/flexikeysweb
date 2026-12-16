"use client";

import { useId, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, Bell, CalendarCheck, Check, Ellipsis, Gamepad2, Globe, Hand, HeartPulse, House, Menu, MessageCircle, Pause, Plus, ShieldCheck, Volume2 } from "lucide-react";
import { Pic, PicTile } from "./Pics";
import { Aloud, Fit, PICTURES, useRound, WEEK, type MockProps } from "./shared";
import { CloudySoft, Him, Logo, useHello, useStart } from "./soft";
import { WEEKDAYS, type Key, type Say } from "./texts";
import type { Lang } from "@/lib/i18n";

// Option H, "Blossom" (D1-directions.md part 4b): pink that melts through white into periwinkle, large light titles in two
// greys, and a ball of small dots. Coral only on the one round thing a parent presses; the child's speaker is violet.

// ---------- The ball of dots: 9 sizes of dot, each size one path of points with round ends ----------
const SIZES = 9;
const DOTS = (() => {
  const d: string[] = Array(SIZES).fill("");
  for (let row = 0; row < 37; row++)
    for (let col = 0; col < 37; col++) {
      const [x, y] = [4 + col * 5.33 + (row % 2) * 2.67, 4 + row * 5.33];
      const far = Math.hypot(x - 100, y - 100) / 97;
      if (far > 1) continue;
      // Light falls from the top left: there the dots are small, at the lower right they nearly touch.
      const light = Math.min(1, Math.hypot(x - 62, y - 48) / 120);
      const size = Math.round((1 - far ** 5) * (0.25 + 0.75 * light) * SIZES) - 1;
      if (size >= 0) d[size] += `M${+x.toFixed(1)} ${+y.toFixed(1)}h.01`;
    }
  return d;
})();
const Dots = ({ className = "" }: { className?: string }) => {
  const id = `h${useId().replace(/[^\w-]/g, "")}`;
  return (
    <svg viewBox="0 0 200 200" className={`h-dots ${className}`} aria-hidden>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="24" y1="30" x2="172" y2="172">
          <stop offset="0" stopColor="var(--d-dot1)" />
          <stop offset="0.36" stopColor="var(--d-dot2)" />
          <stop offset="0.66" stopColor="var(--d-dot3)" />
          <stop offset="1" stopColor="var(--d-dot4)" />
        </linearGradient>
      </defs>
      {DOTS.map((d, n) => d && <path key={n} d={d} fill="none" stroke={`url(#${id})`} strokeWidth={(((n + 1) / SIZES) * 5).toFixed(2)} strokeLinecap="round" />)}
    </svg>
  );
};
const Ball = ({ face, wave, on }: { face: string; wave?: boolean; on?: boolean }) => (
  <div className="h-ball" data-on={on || undefined}>
    <Dots />
    <Him className="h-him">
      <CloudySoft face={face} wave={wave} />
    </Him>
  </div>
);

/** A title in two greys: [words, "grey" = the first words are the quiet part]. */
const CUT: Partial<Record<Key, Record<Lang, [number, string]>>> = {
  L4: { uz: [2, "grey"], ru: [5, "ink"], en: [6, "ink"] },
  P1: { uz: [1, "grey"], ru: [1, "grey"], en: [1, "grey"] },
  P2: { uz: [2, "grey"], ru: [2, "ink"], en: [4, "ink"] },
};
const two = (t: Say, lang: Lang, key: Key) => {
  const words = t(key).split(" ");
  const [n, first] = CUT[key]?.[lang] ?? [0, ""];
  const part = (text: string, grey: boolean) => <span className={grey ? "h-grey" : undefined}>{text}</span>;
  return (
    <>
      {part(words.slice(0, n).join(" "), first === "grey")} {part(words.slice(n).join(" "), first !== "grey")}
    </>
  );
};

const Round = ({ label, big, className = "", children }: { label: string; big?: boolean; className?: string; children: ReactNode }) => (
  <button type="button" className={`h-round ${big ? "h-big" : ""} ${className}`} aria-label={label}>
    {children}
  </button>
);
const Go = ({ kind = "main", onClick, children }: { kind?: "main" | "second" | "child"; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className="h-go t-btn" data-kind={kind} onClick={onClick}>
    {children}
    {kind !== "second" && <ArrowRight size={21} strokeWidth={2.2} aria-hidden />}
  </button>
);
const ICON = { exercises: HeartPulse, games: Gamepad2, plan: CalendarCheck, assistant: MessageCircle, hand: Hand };
const Disc = ({ what, tone = "blue" }: { what: keyof typeof ICON; tone?: "blue" | "pink" }) => {
  const Icon = ICON[what];
  return (
    <span className="h-disc" data-tone={tone}>
      <Icon size={20} strokeWidth={1.9} aria-hidden />
    </span>
  );
};
const Three = ({ t }: { t: Say }) => (
  <div className="h-three">
    {(["exercises", "games", "plan"] as const).map((what) => (
      <button type="button" key={what} className="h-glass">
        <Disc what={what} />
        <span className="t-card">{t(what)}</span>
      </button>
    ))}
  </div>
);
const Task = ({ what, title, who, min, done }: { what: "hand" | "games"; title: string; who: string; min: string; done?: boolean }) => (
  <div className="h-glass h-task">
    <span className="h-task-top">
      <Disc what={what} tone="pink" />
      <b className="t-small">
        {done && <Check size={16} strokeWidth={3} aria-hidden />}
        {min}
      </b>
    </span>
    <span className="t-card">{title}</span>
    <span className="t-small muted">{who}</span>
    <Pic id={what === "hand" ? "hand" : "pad"} />
  </div>
);

function Landing({ t, lang }: MockProps) {
  const { box, face } = useHello();
  return (
    <div className="h-land" ref={box}>
      <div className="dx-screen">
        <header className="h-top">
          <Logo />
          <nav>
            <button type="button" className="h-link desk">
              {t("L1")}
            </button>
            <Round label="Oʻzbekcha, Русский, English">
              <Globe size={20} strokeWidth={1.8} aria-hidden />
            </Round>
            <button type="button" className="h-link desk">
              {t("L2")}
            </button>
            <Round label="Menu" className="phone">
              <Menu size={20} strokeWidth={1.8} aria-hidden />
            </Round>
          </nav>
        </header>
        <main className="h-hero">
          <div className="h-scene">
            <div className="h-side desk" aria-hidden>
              <Task what="hand" title={t("P5")} who={t("P4")} min={t("P8a")} />
            </div>
            <div className="h-mid">
              <p className="h-says t-small">{t("L9")}</p>
              <Ball face={face} wave />
            </div>
            <div className="h-side desk" aria-hidden>
              <Task what="games" title={t("P7")} who={t("P6")} min={t("P8b")} />
            </div>
          </div>
          <Fit className="t-land">{two(t, lang, "L4")}</Fit>
          <p className="t-text muted">{t("L5")}</p>
          <div className="h-do">
            <Go>{t("L6")}</Go>
            <Go kind="second">{t("L7")}</Go>
          </div>
          <p className="t-small h-note">
            <span>
              <ShieldCheck size={20} strokeWidth={1.8} aria-hidden />
              {t("L8")}
            </span>
            <span className="h-about">{t("L3")}</span>
          </p>
          <div className="phone">
            <Three t={t} />
          </div>
        </main>
      </div>
    </div>
  );
}

const Week = ({ t, lang, done }: { t: Say; lang: Lang; done: boolean }) => (
  <ol className="h-week">
    {WEEK.map((d, i) => {
      const look = d === "today" && done ? "done" : d;
      return (
        <li key={i} data-day={look} data-now={d === "today" || undefined}>
          <i aria-hidden>
            {look === "done" && <Check size={17} strokeWidth={3} />}
            {look === "paused" && <Pause size={14} strokeWidth={2.6} />}
          </i>
          <span>{WEEKDAYS[lang][i]}</span>
          <Aloud>{t(look === "today" ? "P3" : look)}</Aloud>
        </li>
      );
    })}
  </ol>
);

function Parent({ t, lang, play }: MockProps) {
  const { box, started, start } = useStart(play);
  const item = (Icon: typeof House, key: Key, on = false) => (
    <button type="button" aria-current={on ? "page" : undefined}>
      <Icon size={21} strokeWidth={1.9} aria-hidden />
      {t(key)}
    </button>
  );
  return (
    <div className="h-home" ref={box}>
      <div className="dx-screen">
        <nav className="h-glass h-nav desk">
          <Logo />
          {item(House, "overview", true)}
          {item(Gamepad2, "games")}
          {item(HeartPulse, "exercises")}
          {item(CalendarCheck, "plan")}
          {item(MessageCircle, "assistant")}
          {item(Ellipsis, "more")}
        </nav>
        <header className="h-top">
          <span className="h-face" aria-hidden>
            {t("P1").split(", ")[1][0]}
          </span>
          <nav>
            <span className="h-tag t-small">{t("week")}</span>
            <Round label="Bell">
              <Bell size={20} strokeWidth={1.8} aria-hidden />
            </Round>
            <Round label="Menu" className="phone">
              <Menu size={20} strokeWidth={1.8} aria-hidden />
            </Round>
          </nav>
        </header>
        <Fit className="t-page h-hi">{two(t, lang, "P1")}</Fit>
        <main>
          <section className="h-glass h-tall">
            <Him className="h-him">
              <CloudySoft face={started ? "glad" : "calm"} wave />
            </Him>
            <h2 className="t-sec">{two(t, lang, "P2")}</h2>
          </section>
          <section className="h-pair">
            <Task what="hand" title={t("P5")} who={t("P4")} min={t("P8a")} done={started} />
            <Task what="games" title={t("P7")} who={t("P6")} min={t("P8b")} done={started} />
          </section>
          <section className="h-glass h-wide">
            <Dots />
            <h2 className="t-sec">{t("P3")}</h2>
            <p className="t-small muted">{t("P9")}</p>
            <p className="h-parts" aria-hidden>
              {[0, 1, 2, 3].map((n) => (
                <i key={n} data-on={started || undefined} />
              ))}
            </p>
            <Go onClick={start}>{t("P10")}</Go>
          </section>
          <Three t={t} />
          <section className="h-glass h-days">
            <h2 className="t-card">{t("P11")}</h2>
            <Week t={t} lang={lang} done={started} />
          </section>
        </main>
        <div className="h-write">
          <span className="h-glass">
            <i aria-hidden>
              <Plus size={20} strokeWidth={1.9} />
            </i>
            <span className="t-text">{t("ask")}</span>
          </span>
          <button type="button" className="h-coral" aria-label={t("assistant")}>
            <ArrowUp size={24} strokeWidth={2.2} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  return (
    <div className="h-child">
      <div className="dx-screen h-game">
        <header>
          <Round big label="Back">
            <ArrowLeft size={32} strokeWidth={1.9} aria-hidden />
          </Round>
          <Round big label="Pause">
            <Pause size={32} strokeWidth={1.9} aria-hidden />
          </Round>
        </header>
        <main>
          <Ball face={right ? "glad" : listening ? "listening" : "calm"} wave={!listening} on={listening} />
          <div className="h-prompt">
            <button type="button" className="h-speak" aria-label={t("C2")} onClick={listen}>
              <Volume2 size={34} aria-hidden />
            </button>
            <div role="status">
              <Fit className="t-child">{t(right ? "C3" : "C1")}</Fit>
            </div>
            <span className="h-voice" data-on={listening || undefined} aria-hidden>
              {[10, 22, 34, 24, 30, 14].map((h, n) => (
                <i key={n} style={{ height: h }} />
              ))}
            </span>
          </div>
          <div className="h-pics">
            {PICTURES.map((id) => (
              <PicTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
            ))}
          </div>
          <div className="h-foot">
            <span className="h-steps" aria-hidden>
              <i data-x="done" />
              <i data-x="done" />
              <i data-x="now" />
              <i />
              <i />
            </span>
            {right && (
              <Go kind="child" onClick={next}>
                {t("C4")}
              </Go>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export const SCREENS_H = { Landing, Parent, Child };
