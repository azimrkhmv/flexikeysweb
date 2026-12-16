"use client";

import type { CSSProperties, ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarCheck, Check, Ellipsis, Gamepad2, Globe, Hand, HeartPulse, House, Menu, MessageCircle, Pause, Send, ShieldCheck, Sparkles, Volume2 } from "lucide-react";
import { Pic, PicTile } from "./Pics";
import { Aloud, Fit, PICTURES, useRound, WEEK, type MockProps } from "./shared";
import { CloudySoft, Him, Logo, useHello, useStart } from "./soft";
import { WEEKDAYS, type Key, type Say } from "./texts";
import type { Lang } from "@/lib/i18n";

// Option G, "Dream" (D1-directions.md part 4b): a pale sky that melts into lavender and peach, cards of frosted glass, and
// Cloudy inside a glowing glass ball. Violet only where you press.

const Round = ({ label, big, className = "", onClick, children }: { label: string; big?: boolean; className?: string; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className={`g-round ${big ? "g-big" : ""} ${className}`} aria-label={label} onClick={onClick}>
    {children}
  </button>
);
const Pill = ({ kind = "main", big, onClick, children }: { kind?: "main" | "second"; big?: boolean; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className={`g-pill t-btn ${big ? "g-big" : ""}`} data-kind={kind} onClick={onClick}>
    {children}
  </button>
);

/** Cloudy in his ball of soft glass. --b = its width. */
const Ball = ({ face, wave, className = "" }: { face: string; wave?: boolean; className?: string }) => (
  <div className={`g-ball ${className}`}>
    <Him className="g-him">
      <CloudySoft face={face} wave={wave} />
    </Him>
  </div>
);

const COLOUR: Record<string, string> = { exercises: "green", games: "violet", plan: "orange", assistant: "blue" };
const ICON = { exercises: Hand, games: Gamepad2, plan: CalendarCheck, assistant: MessageCircle };
type What = keyof typeof ICON;
const Dot = ({ what }: { what: What }) => {
  const Icon = ICON[what];
  return (
    <span className="g-dot" style={{ "--c": `var(--d-${COLOUR[what]})` } as CSSProperties}>
      <Icon size={22} strokeWidth={2.1} aria-hidden />
    </span>
  );
};

/** A ring of segments: `of` in all, `on` filled. No number and no percentage. */
function Ring({ of, on, what }: { of: number; on: number; what: What }) {
  const part = 100 / of;
  const gap = of > 1 ? 9 : 0;
  const arc = (n: number, colour: string) => <circle key={n} cx="20" cy="20" r="15.9" fill="none" stroke={colour} strokeWidth="4.6" strokeLinecap="round" pathLength="100" strokeDasharray={`${part - gap} ${100 - part + gap}`} strokeDashoffset={-(n * part + gap / 2)} />;
  return (
    <svg viewBox="0 0 40 40" className="g-ring" aria-hidden>
      {Array.from({ length: of }, (_, n) => arc(n, n < on ? `var(--d-${COLOUR[what]})` : `color-mix(in srgb, var(--d-${COLOUR[what]}) 22%, var(--d-card))`))}
    </svg>
  );
}

const Quick = ({ what, title, line, children }: { what: What; title: string; line: string; children?: ReactNode }) => (
  <button type="button" className="g-glass g-quick">
    <span className="g-quick-top">
      <Dot what={what} />
      <i aria-hidden>
        <ArrowUpRight size={18} strokeWidth={2.1} />
      </i>
    </span>
    <span className="g-quick-low">
      <span>
        <span className="t-small muted">{title}</span>
        <b className="t-card">{line}</b>
      </span>
      {children}
    </span>
  </button>
);

const Steps = ({ on, of = 4 }: { on: number; of?: number }) => (
  <span className="g-bar" aria-hidden>
    {Array.from({ length: of }, (_, n) => (
      <i key={n} data-on={n < on || undefined} data-next={(on === 0 && n === 0) || undefined} />
    ))}
  </span>
);

function Landing({ t }: MockProps) {
  const { box, face } = useHello();
  return (
    <div className="g-land" ref={box}>
      <div className="dx-screen">
        <header className="g-top">
          <Logo />
          <nav>
            <button type="button" className="g-link desk">
              {t("L1")}
            </button>
            <Round label="Oʻzbekcha, Русский, English">
              <Globe size={20} aria-hidden />
            </Round>
            <button type="button" className="g-link desk">
              {t("L2")}
            </button>
            <Round label="Menu" className="phone">
              <Menu size={20} aria-hidden />
            </Round>
          </nav>
        </header>
        <main className="g-hero">
          <div className="g-scene">
            <Ball face={face} wave />
            <p className="g-glass g-says t-small">{t("L9")}</p>
            <div className="g-glass g-float g-float1 desk" aria-hidden>
              <Dot what="exercises" />
              <span>
                <b className="t-card">{t("P5")}</b>
                <span className="t-small muted">{t("P8a")}</span>
              </span>
              <Ring of={1} on={1} what="exercises" />
            </div>
            <div className="g-glass g-float g-float2 desk" aria-hidden>
              <Dot what="games" />
              <span>
                <b className="t-card">{t("P7")}</b>
                <span className="t-small muted">{t("P8b")}</span>
              </span>
              <Ring of={3} on={2} what="games" />
            </div>
          </div>
          <div className="g-copy">
            <p className="t-small g-about">{t("L3")}</p>
            <Fit className="t-land">{t("L4")}</Fit>
            <p className="t-text muted">{t("L5")}</p>
            <div className="g-do">
              <Pill>{t("L6")}</Pill>
              <Pill kind="second">{t("L7")}</Pill>
            </div>
            <p className="t-small g-note">
              <ShieldCheck size={20} aria-hidden />
              {t("L8")}
            </p>
          </div>
        </main>
        <div className="g-four">
          <Quick what="exercises" title={t("P4")} line={t("exercises")} />
          <Quick what="games" title={t("P6")} line={t("games")} />
          <Quick what="plan" title={t("week")} line={t("plan")} />
          <Quick what="assistant" title={t("ask")} line={t("assistant")} />
        </div>
      </div>
    </div>
  );
}

const Week = ({ t, lang, done }: { t: Say; lang: Lang; done: boolean }) => (
  <ol className="g-week">
    {WEEK.map((d, i) => {
      const look = d === "today" && done ? "done" : d;
      return (
        <li key={i} data-day={look} data-now={d === "today" || undefined}>
          <span>{WEEKDAYS[lang][i]}</span>
          <i aria-hidden>
            {look === "done" && <Check size={15} strokeWidth={3.6} />}
            {look === "paused" && <Pause size={13} strokeWidth={3} />}
          </i>
          <Aloud>{t(look === "today" ? "P3" : look)}</Aloud>
        </li>
      );
    })}
  </ol>
);

function Parent({ t, lang, play }: MockProps) {
  const { box, started, start } = useStart(play);
  // "Salom, Dilnoza": the greeting small, the name large.
  const [hello, name] = t("P1").split(", ");
  const item = (Icon: typeof House, key: Key, on = false, className = "") => (
    <button type="button" aria-current={on ? "page" : undefined} aria-label={t(key)} className={className}>
      <Icon size={22} aria-hidden />
      <span>{t(key)}</span>
    </button>
  );
  const task = (pic: string, title: Key, who: Key, min: Key, of: number) => (
    <li className="g-glass g-task">
      <span className="g-photo">
        <Pic id={pic} />
      </span>
      <span className="g-what">
        <span className="t-card">{t(title)}</span>
        <span className="t-small muted">{t(who)}</span>
        <span className="g-line">
          <Steps of={of} on={started ? of : 0} />
          <b className="t-small">{t(min)}</b>
        </span>
      </span>
      {started ? <Check className="g-ok" size={22} strokeWidth={3} aria-hidden /> : <ArrowRight size={22} aria-hidden />}
    </li>
  );
  return (
    <div className="g-home" ref={box}>
      <div className="dx-screen">
        <nav className="g-nav">
          <Logo className="desk" />
          <div>
            {item(House, "overview", true)}
            {item(Gamepad2, "games")}
            {item(HeartPulse, "exercises")}
            {item(CalendarCheck, "plan")}
            {item(MessageCircle, "assistant", false, "desk")}
            {item(Ellipsis, "more", false, "desk")}
          </div>
          <button type="button" className="g-spark phone" aria-label={t("assistant")}>
            <Sparkles size={26} aria-hidden />
          </button>
        </nav>
        <header className="g-top">
          <span className="g-face" aria-hidden>
            {name[0]}
          </span>
          <h1 className="g-name">
            <span className="t-small">{hello},</span> <span className="t-page">{name}</span>
          </h1>
          <Round label="Bell">
            <Bell size={20} aria-hidden />
          </Round>
        </header>
        <main>
          <section className="g-glass g-goal">
            <h2 className="t-sec">{t("P3")}</h2>
            <p className="g-goal-n">
              <b>{started ? 12 : 0}</b> / {t("total")}
            </p>
            <Steps on={started ? 4 : 0} />
            <p className="t-small g-goal-ask">{t("P2")}</p>
            <Him className="g-stand">
              <CloudySoft wave face={started ? "glad" : "calm"} />
            </Him>
            <Pill onClick={start}>{t("P10")}</Pill>
          </section>
          <section className="g-tiles4">
            <Quick what="exercises" title={t("exercises")} line={t("P8a")}>
              <Ring of={1} on={started ? 1 : 0} what="exercises" />
            </Quick>
            <Quick what="games" title={t("games")} line={t("P8b")}>
              <Ring of={3} on={started ? 3 : 0} what="games" />
            </Quick>
            <Quick what="plan" title={t("plan")} line={t("week")}>
              <Ring of={4} on={1} what="plan" />
            </Quick>
            <Quick what="assistant" title={t("ask")} line={t("assistant")} />
          </section>
          <section className="g-tasks">
            <h2 className="t-sec">{t("tasks")}</h2>
            <ul>
              {task("hand", "P5", "P4", "P8a", 1)}
              {task("pad", "P7", "P6", "P8b", 3)}
            </ul>
          </section>
          <section className="g-glass g-days">
            <h2 className="t-sec">{t("P11")}</h2>
            <Week t={t} lang={lang} done={started} />
          </section>
          <div className="g-glass g-write">
            <Dot what="assistant" />
            <span className="t-text muted">{t("ask")}</span>
            <i aria-hidden>
              <Send size={20} />
            </i>
          </div>
        </main>
      </div>
    </div>
  );
}

function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  return (
    <div className="g-child">
      <div className="dx-screen g-game">
        <header>
          <Round big label="Back">
            <ArrowLeft size={32} aria-hidden />
          </Round>
          <Round big label="Pause">
            <Pause size={32} aria-hidden />
          </Round>
        </header>
        <main>
          <div className="g-asks">
            <Ball face={right ? "glad" : listening ? "listening" : "calm"} wave={!listening} />
            <div role="status">
              <Fit className="t-child">{t(right ? "C3" : "C1")}</Fit>
            </div>
          </div>
          <div className="g-pics">
            {PICTURES.map((id) => (
              <PicTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
            ))}
          </div>
          <div className="g-foot">
            <span className="g-steps" aria-hidden>
              <i data-x="done" />
              <i data-x="done" />
              <i data-x="now" />
              <i />
              <i />
            </span>
            <button type="button" className="g-speak" aria-label={t("C2")} onClick={listen}>
              <Volume2 size={34} aria-hidden />
            </button>
            <span className="g-next">
              {right && (
                <Pill big onClick={next}>
                  {t("C4")}
                </Pill>
              )}
            </span>
          </div>
        </main>
      </div>
    </div>
  );
}

export const SCREENS_G = { Landing, Parent, Child };
