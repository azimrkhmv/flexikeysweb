"use client";

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Bell, CalendarCheck, Check, Ellipsis, Gamepad2, Globe, HeartPulse, House, Menu, MessageCircle, Pause, ShieldCheck, Volume2 } from "lucide-react";
import { Pic, PicTile } from "./Pics";
import { Aloud, Fit, PICTURES, useRound, WEEK, type MockProps } from "./shared";
import { CloudySoft, Fluff, Him, Logo, useHello, useStart } from "./soft";
import { WEEKDAYS, type Key, type Say } from "./texts";
import type { Lang } from "@/lib/i18n";

// Option F, "Buddy" (D1-directions.md part 4b): an indigo evening sky that melts into lavender, white cards on it, and
// Cloudy twice on the home: next to the greeting, and leaning over the edge of today's card.

const Round = ({ label, big, className = "", onClick, children }: { label: string; big?: boolean; className?: string; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className={`f-round ${big ? "f-big" : ""} ${className}`} aria-label={label} onClick={onClick}>
    {children}
  </button>
);

/** A pill; `go` adds the round end with an arrow. */
function Pill({ kind = "main", go, big, onClick, children }: { kind?: "main" | "light" | "second"; go?: boolean; big?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`f-pill t-btn ${big ? "f-big" : ""}`} data-kind={kind} onClick={onClick}>
      <span>{children}</span>
      {go && (
        <i aria-hidden>
          <ArrowRight size={20} strokeWidth={2.6} />
        </i>
      )}
    </button>
  );
}

const Feature = ({ pic, title, children }: { pic: string; title: string; children: ReactNode }) => (
  <div className="f-card f-feature">
    <Pic id={pic} />
    <p className="t-card">{title}</p>
    <p className="t-small muted">{children}</p>
  </div>
);

const Sky = () => (
  <>
    <i className="f-warm" aria-hidden />
    <i className="f-sky" aria-hidden />
  </>
);

function Landing({ t }: MockProps) {
  const { box, face } = useHello();
  return (
    <div className="f-land" ref={box}>
      <Sky />
      <div className="dx-screen">
        <header className="f-bar">
          <Logo />
          <nav>
            <button type="button" className="f-link desk">
              {t("L1")}
            </button>
            <Round label="Oʻzbekcha, Русский, English">
              <Globe size={21} aria-hidden />
            </Round>
            <button type="button" className="f-link desk">
              {t("L2")}
            </button>
            <Round label="Menu" className="phone">
              <Menu size={21} aria-hidden />
            </Round>
          </nav>
        </header>
        <main className="f-hero">
          <div className="f-scene">
            <div className="f-deal" aria-hidden>
              {["hand", "star", "pad"].map((p) => (
                <span key={p}>
                  <Pic id={p} />
                </span>
              ))}
            </div>
            <Him className="f-him">
              <CloudySoft face={face} wave />
            </Him>
            <Fluff className="f-bank" />
            <Fluff kind="low" className="f-bank2" />
            <p className="f-says t-small">{t("L9")}</p>
          </div>
          <div className="f-copy">
            <p className="t-small f-about">{t("L3")}</p>
            <Fit className="t-land">{t("L4")}</Fit>
            <p className="t-text f-lead">{t("L5")}</p>
            <div className="f-do">
              <Pill go>{t("L6")}</Pill>
              <Pill kind="second">{t("L7")}</Pill>
            </div>
            <p className="t-small f-note">
              <ShieldCheck size={20} aria-hidden />
              {t("L8")}
            </p>
          </div>
        </main>
        <div className="f-four">
          <Feature pic="hand" title={t("exercises")}>
            {t("P4")}
          </Feature>
          <Feature pic="pad" title={t("games")}>
            {t("P6")}
          </Feature>
          <Feature pic="plan" title={t("plan")}>
            {t("week")}
          </Feature>
          <Feature pic="chat" title={t("assistant")}>
            {t("ask")}
          </Feature>
        </div>
      </div>
    </div>
  );
}

const Small = ({ pic, label, n, unit }: { pic: string; label: string; n: number; unit: string }) => (
  <div className="f-card f-small">
    <Pic id={pic} />
    <span className="t-small muted">{label}</span>
    <b>{n}</b>
    <span className="f-unit">{unit}</span>
  </div>
);

function Week({ t, lang, done }: { t: Say; lang: Lang; done: boolean }) {
  return (
    <ol className="f-week">
      {WEEK.map((d, i) => {
        const look = d === "today" && done ? "done" : d;
        return (
          <li key={i} data-day={look} data-now={d === "today" || undefined}>
            <span>{WEEKDAYS[lang][i]}</span>
            <i aria-hidden>
              {look === "done" && <Check size={17} strokeWidth={3.5} />}
              {look === "paused" && <Pause size={14} strokeWidth={3} />}
            </i>
            <Aloud>{t(look === "today" ? "P3" : look)}</Aloud>
          </li>
        );
      })}
    </ol>
  );
}

function Parent({ t, lang, play }: MockProps) {
  const { box, started, start } = useStart(play);
  const item = (Icon: typeof House, key: Key, on = false, className = "") => (
    <button type="button" aria-current={on ? "page" : undefined} className={className}>
      <Icon size={22} aria-hidden />
      {t(key)}
    </button>
  );
  const task = (pic: string, title: Key, who: Key, min: Key, done: boolean) => (
    <li className="f-card f-task">
      <span className="f-square">
        <Pic id={pic} />
      </span>
      <span className="f-what">
        <span className="t-card">{t(title)}</span>
        <span className="t-small muted">
          {t(who)} · {t(min)}
        </span>
      </span>
      <span className="f-tick" data-on={done || undefined}>
        {done && <Check size={18} strokeWidth={3.4} aria-hidden />}
        <Aloud>{t(done ? "done" : "coming")}</Aloud>
      </span>
    </li>
  );
  return (
    <div className="f-home" ref={box}>
      <Sky />
      <div className="dx-screen">
        <nav className="f-nav">
          <Logo className="desk" />
          {item(House, "overview", true)}
          {item(Gamepad2, "games")}
          {item(HeartPulse, "exercises")}
          {item(CalendarCheck, "plan")}
          {item(MessageCircle, "assistant", false, "desk")}
          {item(Ellipsis, "more", false, "desk")}
        </nav>
        <header className="f-top">
          <Round label="Menu" className="phone">
            <Menu size={21} aria-hidden />
          </Round>
          <span className="f-two-round">
            <Round label="Bell">
              <Bell size={20} aria-hidden />
            </Round>
            <Round label="Oʻzbekcha, Русский, English">
              <Globe size={20} aria-hidden />
            </Round>
          </span>
        </header>
        <main>
          <div className="f-hi">
            <div>
              <Fit className="t-page">{t("P1")}</Fit>
              <p className="t-small">{t("P9")}</p>
            </div>
            <p className="f-bubble t-small">{t("P2")}</p>
            <Him className="f-him">
              <CloudySoft wave shadow={false} face={started ? "glad" : "calm"} />
            </Him>
          </div>
          <div className="f-three">
            <Small pic="pad" label={t("games")} n={3} unit={t("P8b")} />
            <Small pic="hand" label={t("exercises")} n={1} unit={t("P8a")} />
            <Small pic="star" label={t("P11")} n={started ? 2 : 1} unit={t("done")} />
          </div>
          <section className="f-go">
            <div className="f-lean">
              <CloudySoft shadow={false} face="glad" />
              <Fluff className="f-bank" />
            </div>
            <div className="f-now">
              <h2 className="t-sec">{t("P3")}</h2>
              <p className="f-bar4">
                {[0, 1, 2, 3].map((n) => (
                  <i key={n} data-x={started ? "done" : n === 0 ? "now" : undefined} />
                ))}
                <b className="t-small">{started ? 4 : 0}/4</b>
              </p>
              <p className="f-chips t-small">
                <span>{t("P7")}</span>
                <span>{t("total")}</span>
              </p>
            </div>
            <Pill kind="light" go onClick={start}>
              {t("P10")}
            </Pill>
          </section>
          <div className="f-side">
          <section className="f-list">
            <h2 className="t-sec">{t("tasks")}</h2>
            <ul>
              {task("hand", "P5", "P4", "P8a", started)}
              {task("pad", "P7", "P6", "P8b", started)}
            </ul>
          </section>
          <section className="f-card f-days">
            <h2 className="t-sec">{t("P11")}</h2>
            <Week t={t} lang={lang} done={started} />
          </section>
          </div>
          <div className="f-pair">
            <div className="f-card f-plan">
              <span className="f-row">
                <Pic id="plan" />
                <span className="t-card">{t("plan")}</span>
              </span>
              <span className="f-weeks" aria-hidden>
                <i data-x="done" />
                <i data-x="now" />
                <i />
                <i />
              </span>
              <span className="t-small muted">{t("week")}</span>
            </div>
            <div className="f-card f-chat">
              <span className="f-row">
                <Pic id="chat" />
                <span className="t-card">{t("assistant")}</span>
              </span>
              <span className="f-ask t-small">
                {t("ask")}
                <i aria-hidden>
                  <ArrowRight size={16} strokeWidth={3} />
                </i>
              </span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  return (
    <div className="f-child">
      <Sky />
      <div className="dx-screen f-game">
        <header>
          <Round big label="Back">
            <ArrowLeft size={32} aria-hidden />
          </Round>
          <Round big label="Pause">
            <Pause size={32} aria-hidden />
          </Round>
        </header>
        <main>
          <div className="f-asks">
            <div className="f-him">
              <CloudySoft shadow={false} wave={!listening} face={right ? "glad" : listening ? "listening" : "calm"} />
            </div>
            <div className="f-card f-prompt">
              <button type="button" className="f-speak" aria-label={t("C2")} onClick={listen}>
                <Volume2 size={34} aria-hidden />
              </button>
              <div role="status">
                <Fit className="t-child">{t(right ? "C3" : "C1")}</Fit>
              </div>
            </div>
          </div>
          <div className="f-tiles">
            {PICTURES.map((id) => (
              <PicTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
            ))}
          </div>
          <div className="f-foot">
            <span className="f-steps" aria-hidden>
              <i data-x="done" />
              <i data-x="done" />
              <i data-x="now" />
              <i />
              <i />
            </span>
            {right && (
              <Pill big go onClick={next}>
                {t("C4")}
              </Pill>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export const SCREENS_F = { Landing, Parent, Child };
