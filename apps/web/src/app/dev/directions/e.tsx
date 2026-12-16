"use client";

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Bell, CalendarCheck, Check, ChevronsRight, Ellipsis, Gamepad2, Globe, Hand, HeartPulse, House, Menu, MessageCircle, Pause, Play, ShieldCheck, Volume2 } from "lucide-react";
import { Pic, PicTile } from "./Pics";
import { Aloud, Fit, PICTURES, useRound, WEEK, type MockProps } from "./shared";
import { CloudySoft, Him, Logo, useHello, useStart } from "./soft";
import { WEEKDAYS, type Key, type Say } from "./texts";
import type { Lang } from "@/lib/i18n";

// Option E, "Fresh" (D1-directions.md part 4b): lime and soft green, a white sheet with a wave for its top edge, pastel
// tiles that each carry a small graphic, and one yellow button.

const Square = ({ label, big, className = "", children }: { label: string; big?: boolean; className?: string; children: ReactNode }) => (
  <button type="button" className={`e-square ${big ? "e-big" : ""} ${className}`} aria-label={label}>
    {children}
  </button>
);

/** The yellow pill: a round white end at the left, small arrows before the round end at the right. */
const Go = ({ icon, big, onClick, children }: { icon?: ReactNode; big?: boolean; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className={`e-go t-btn ${big ? "e-big" : ""}`} onClick={onClick}>
    {icon && <i aria-hidden>{icon}</i>}
    <span>{children}</span>
    <ChevronsRight className="e-chev" size={20} aria-hidden />
    <i aria-hidden>
      <ArrowRight size={21} strokeWidth={2.2} />
    </i>
  </button>
);

/** The white sheet's top edge: low at the left, high and round at the right. */
const Wave = () => (
  <svg className="e-wave" viewBox="0 0 390 84" preserveAspectRatio="none" aria-hidden>
    <path d="M0 84 V66 C0 58 8 56 18 56 C96 56 140 48 200 24 C248 5 292 0 340 0 C374 0 390 14 390 44 V84Z" fill="var(--d-card)" />
  </svg>
);
/** Thin lines and soft stars of the lime ground. */
const Lines = () => (
  <svg className="e-lines" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
    <g fill="none" stroke="var(--d-leafLine)" strokeWidth="2">
      <path d="M-20 560 C260 500 420 700 720 600 S1180 300 1460 420" />
      <path d="M-20 300 C240 420 460 260 700 330 S1160 620 1460 560" opacity="0.6" />
      <path d="M420 -20 C560 180 860 120 980 330 S1260 760 1460 780" opacity="0.5" />
    </g>
    {[[560, 150, 1], [900, 760, 1.5], [1330, 180, 1.8], [90, 760, 1.4], [760, 60, 0.7], [620, 640, 0.8]].map(([x, y, s]) => (
      <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -24 Q4 -27 8 -20 L13 -9 L25 -7 Q32 -5 26 1 L17 9 L19 21 Q19 28 12 25 L0 19 L-12 25 Q-19 28 -19 21 L-17 9 L-26 1 Q-32 -5 -25 -7 L-13 -9 L-8 -20 Q-4 -27 0 -24Z" fill="var(--d-leafLine)" opacity="0.4" />
    ))}
  </svg>
);

// ---------- The small graphics of the tiles ----------
const Bars = ({ on }: { on: number }) => (
  <span className="e-bars" aria-hidden>
    {[64, 46, 82, 58, 92, 70, 50].map((h, n) => (
      <i key={n} data-on={n < on || undefined} style={{ height: `${h}%` }} />
    ))}
  </span>
);
const Water = ({ children }: { children: ReactNode }) => (
  <span className="e-water">
    <svg viewBox="0 0 100 100" aria-hidden>
      <path d="M0 64 C16 52 32 54 50 63 S84 72 100 58 V100 H0Z" fill="var(--d-water1)" />
      <path d="M0 76 C18 64 36 70 54 76 S86 80 100 70 V100 H0Z" fill="var(--d-water2)" />
    </svg>
    <b>{children}</b>
  </span>
);
/** Seven parts of a ring, one per day. */
const Ring = ({ on, children }: { on: number; children: ReactNode }) => (
  <span className="e-ring">
    <svg viewBox="0 0 100 100" aria-hidden>
      {Array.from({ length: 7 }, (_, n) => (
        <circle key={n} cx="50" cy="50" r="43" fill="none" stroke={n < on ? "var(--d-rose)" : "var(--d-roseRest)"} strokeWidth="8" strokeLinecap="round" pathLength="140" strokeDasharray="12 128" strokeDashoffset={-n * 20 - 4} />
      ))}
    </svg>
    {children}
  </span>
);
/** Four weeks as dots on a way; the second is now. */
const Way = () => (
  <svg className="e-way" viewBox="0 0 130 62" aria-hidden>
    <path d="M10 14 C30 14 30 44 48 46 S76 18 90 20 S112 44 120 52" fill="none" stroke="var(--d-green)" strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round" />
    <circle cx="10" cy="14" r="7" fill="var(--d-green)" />
    <circle cx="48" cy="46" r="13" fill="var(--d-card)" />
    <circle cx="48" cy="46" r="8" fill="var(--d-green)" />
    <circle cx="90" cy="20" r="7" fill="var(--d-greenRest)" />
    <circle cx="120" cy="52" r="7" fill="var(--d-greenRest)" />
  </svg>
);

const Tile = ({ colour, pic, title, line, children }: { colour: string; pic: string; title: string; line?: string; children: ReactNode }) => (
  <div className="e-tile" data-c={colour}>
    <p className="t-card">{title}</p>
    {line && <p className="t-small muted">{line}</p>}
    <Pic id={pic} />
    <div className="e-mini">{children}</div>
  </div>
);
const Tiles = ({ t, done = false }: { t: Say; done?: boolean }) => (
  <>
    <Tile colour="peach" pic="hand" title={t("P5")} line={t("P4")}>
      <Bars on={done ? 3 : 1} />
      <b>{t("P8a")}</b>
    </Tile>
    <Tile colour="sky" pic="pad" title={t("P7")} line={t("P6")}>
      <Water>{t("P8b")}</Water>
    </Tile>
    <Tile colour="pink" pic="star" title={t("P11")}>
      <Ring on={done ? 2 : 1}>
        <span>
          <b>{done ? 2 : 1}</b>
          <span>{t("done")}</span>
        </span>
      </Ring>
    </Tile>
    <Tile colour="green" pic="plan" title={t("plan")} line={t("week")}>
      <Way />
    </Tile>
  </>
);

/** Cloudy in the middle of a ring like a clock, with two round stops on it. */
const Clock = ({ face }: { face: string }) => (
  <div className="e-clock">
    <i className="e-stop e-stop1" aria-hidden>
      <Hand size={20} />
    </i>
    <i className="e-stop e-stop2" aria-hidden>
      <Gamepad2 size={20} />
    </i>
    <Him className="e-him">
      <CloudySoft face={face} wave />
    </Him>
  </div>
);

function Landing({ t }: MockProps) {
  const { box, face } = useHello();
  return (
    <div className="e-land" ref={box}>
      <Lines />
      <div className="dx-screen">
        <header className="e-bar">
          <Logo />
          <nav>
            <button type="button" className="e-link desk">
              {t("L1")}
            </button>
            <Square label="Oʻzbekcha, Русский, English">
              <Globe size={20} aria-hidden />
            </Square>
            <button type="button" className="e-link desk">
              {t("L2")}
            </button>
            <Square label="Menu" className="phone">
              <Menu size={20} aria-hidden />
            </Square>
          </nav>
        </header>
        <main className="e-hero">
          <div className="e-scene">
            <div className="e-fan desk" aria-hidden>
              <Tiles t={t} />
            </div>
            <Clock face={face} />
            <p className="e-says t-small">{t("L9")}</p>
          </div>
          <div className="e-sheet">
            <Wave />
            <p className="t-small e-about">{t("L3")}</p>
            <Fit className="t-land">{t("L4")}</Fit>
            <p className="t-text muted">{t("L5")}</p>
            <div className="e-do">
              <Go>{t("L6")}</Go>
              <button type="button" className="e-second t-btn">
                {t("L7")}
              </button>
            </div>
            <p className="t-small e-note">
              <ShieldCheck size={20} aria-hidden />
              {t("L8")}
            </p>
            <div className="e-grid phone">
              <Tiles t={t} />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

const Week = ({ t, lang, done }: { t: Say; lang: Lang; done: boolean }) => (
  <ol className="e-week">
    {WEEK.map((d, i) => {
      const look = d === "today" && done ? "done" : d;
      return (
        <li key={i} data-day={look} data-now={d === "today" || undefined}>
          <i aria-hidden>
            <span>
              {look === "done" && <Check size={17} strokeWidth={3.2} />}
              {look === "paused" && <Pause size={14} strokeWidth={2.8} />}
              {look === "today" && <Play size={14} strokeWidth={2.8} />}
            </span>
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
  const item = (Icon: typeof House, key: Key, on = false, className = "") => (
    <button type="button" aria-current={on ? "page" : undefined} className={className}>
      <i aria-hidden>
        <Icon size={21} />
      </i>
      {t(key)}
    </button>
  );
  return (
    <div className="e-home" ref={box}>
      <div className="dx-screen">
        <nav className="e-nav">
          <Logo className="desk" />
          {item(House, "overview", true)}
          {item(Gamepad2, "games")}
          {item(HeartPulse, "exercises")}
          {item(CalendarCheck, "plan")}
          {item(MessageCircle, "assistant", false, "desk")}
          {item(Ellipsis, "more", false, "desk")}
        </nav>
        <header className="e-top">
          <Square label="Menu" className="phone">
            <Menu size={20} aria-hidden />
          </Square>
          <Square label="Bell">
            <Bell size={20} aria-hidden />
          </Square>
          <span className="e-face" aria-hidden>
            {t("P1").split(", ")[1][0]}
          </span>
        </header>
        <Fit className="t-page e-hi">{t("P1")}</Fit>
        <main className="e-sheet">
          <Wave />
          <section className="e-today">
            <svg className="e-hills" viewBox="0 0 358 220" preserveAspectRatio="none" aria-hidden>
              <path d="M0 0 H150 C120 60 60 40 40 90 C28 120 10 118 0 124Z M358 220 H120 C170 190 190 150 250 156 C310 162 330 120 358 110Z" fill="var(--d-today2)" />
            </svg>
            <span className="e-spot">
              <Him className="e-him">
                <CloudySoft face={started ? "glad" : "calm"} wave />
              </Him>
            </span>
            <div>
              <h2 className="t-sec">{t("P2")}</h2>
              <p className="e-dots" aria-hidden>
                {[0, 1, 2, 3].map((n) => (
                  <i key={n} data-on={started || undefined} />
                ))}
              </p>
              <p className="t-small muted">{t("P9")}</p>
              <Go icon={<Play size={20} strokeWidth={2.2} />} onClick={start}>
                {t("P10")}
              </Go>
            </div>
          </section>
          <section className="e-grid">
            <Tiles t={t} done={started} />
          </section>
          <section className="e-days">
            <h2 className="t-sec">{t("P11")}</h2>
            <Week t={t} lang={lang} done={started} />
          </section>
          <section className="e-chat">
            <i aria-hidden>
              <MessageCircle size={21} />
            </i>
            <span className="t-card">{t("assistant")}</span>
            <span className="e-ask t-small">
              {t("ask")}
              <ArrowRight size={18} aria-hidden />
            </span>
          </section>
        </main>
      </div>
    </div>
  );
}

const PASTEL = { cat: "peach", apple: "pink", fish: "sky", ball: "green" } as const;

function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  return (
    <div className="e-child">
      <div className="dx-screen e-game">
        <header>
          <Square big label="Back">
            <ArrowLeft size={32} aria-hidden />
          </Square>
          <Square big label="Pause">
            <Pause size={32} aria-hidden />
          </Square>
        </header>
        <main>
          <span className="e-spot">
            <span className="e-him">
              <CloudySoft face={right ? "glad" : listening ? "listening" : "calm"} wave={!listening} />
            </span>
          </span>
          <button type="button" className="e-prompt" aria-label={`${t("C1")}. ${t("C2")}`} onClick={listen}>
            <i aria-hidden>
              <Volume2 size={32} />
            </i>
            <Fit as="p" className="t-child">
              {t(right ? "C3" : "C1")}
            </Fit>
          </button>
          <p role="status" className="sr-only">
            {right ? t("C3") : ""}
          </p>
          <div className="e-pics">
            {PICTURES.map((id) => (
              <span key={id} data-c={PASTEL[id]}>
                <PicTile id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
              </span>
            ))}
          </div>
          <div className="e-foot">
            <span className="e-steps" aria-hidden>
              <i data-x="done" />
              <i data-x="done" />
              <i data-x="now" />
              <i />
              <i />
            </span>
            {right && (
              <Go big onClick={next}>
                {t("C4")}
              </Go>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export const SCREENS_E = { Landing, Parent, Child };
