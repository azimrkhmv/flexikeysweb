"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Bell, CalendarCheck, Ellipsis, Gamepad2, Globe, Hand, HeartPulse, House, Menu, Pause, Volume2 } from "lucide-react";
import { Button, Cards, ChildTile, Cloudy, Patch, Place, Week } from "./a";
import { Fit, PICTURES, useMoment, useRound, type MockProps } from "./shared";

// The three mock screens of direction A (D1-directions.md A10).

// The quilt: "○" is the empty place. Rows after the spec's repeat it, for screens taller than the drawing.
const PHONE = ["S ○ T", "L/P B S/C", "T S L", "P C/S B"];
const DESK = ["S T/S B P C", "L ○ S/B T L/P", "P B C/L S T", "C/S T P L/B S", "B S L/T C P", "S T/S B P C", "L C S/B T L/P"];
const ICONS: Record<string, ReactNode> = { S: <Hand size={44} aria-hidden />, T: <Gamepad2 size={44} aria-hidden />, B: <Volume2 size={44} aria-hidden /> };

function Quilt({ rows, className }: { rows: string[]; className: string }) {
  const all = rows.join(" ").split(" ");
  return (
    <div className={`a-quilt ${className}`}>
      {all.map((c, i) => (c === "○" ? <Place key={i} /> : <Patch key={i} c={c}>{all.indexOf(c) === i && ICONS[c]}</Patch>))}
    </div>
  );
}

export function Landing({ t }: MockProps) {
  const [face, setFace] = useState("calm");
  useMoment(() => setFace("glad"), 1400);
  return (
    <div className="dx-screen a-land">
      <header className="a-bar">
        <span className="a-word">FlexiKeys</span>
        <nav>
          <button type="button" className="a-link desk">
            {t("L1")}
          </button>
          <button type="button" className="a-icon" aria-label="Oʻzbekcha, Русский, English">
            <Globe size={26} aria-hidden />
          </button>
          <button type="button" className="a-link desk">
            {t("L2")}
          </button>
          <button type="button" className="a-icon phone" aria-label="Menu">
            <Menu size={26} aria-hidden />
          </button>
        </nav>
      </header>
      <main>
        <div className="a-copy">
          <p className="t-small a-over">{t("L3")}</p>
          <Fit className="t-land">{t("L4")}</Fit>
          <p className="t-text">{t("L5")}</p>
          <div className="a-go">
            <Button>{t("L6")}</Button>
            <Button kind="second">{t("L7")}</Button>
          </div>
          <p className="t-small muted a-note">{t("L8")}</p>
        </div>
        <div className="a-stage">
          <div className="a-stand">
            <p className="a-says">{t("L9")}</p>
            <Cloudy face={face} className="a-him" />
          </div>
          <div className="a-field">
            <Quilt rows={PHONE} className="phone" />
            <Quilt rows={DESK} className="desk" />
          </div>
        </div>
      </main>
    </div>
  );
}

export function Parent({ t, lang, play }: MockProps) {
  const [plays, setPlays] = useState(0);
  const [face, setFace] = useState("calm");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const start = () => {
    setPlays((n) => n + 1);
    setFace("calm");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFace("glad"), 800);
  };
  useMoment(start, 700, play);
  const item = (Icon: typeof House, key: "overview" | "games" | "exercises" | "plan" | "more", on = false) => (
    <button type="button" aria-current={on ? "page" : undefined}>
      <span className="a-nav-icon">
        <Icon size={24} aria-hidden />
      </span>
      {t(key)}
    </button>
  );
  return (
    <div className="dx-screen a-home">
      <nav className="a-nav">
        <span className="a-word desk">FlexiKeys</span>
        {item(House, "overview", true)}
        {item(Gamepad2, "games")}
        {item(HeartPulse, "exercises")}
        {item(CalendarCheck, "plan")}
        {item(Ellipsis, "more")}
      </nav>
      <header className="a-bar">
        <h1 className="a-hello">{t("P1")}</h1>
        <button type="button" className="a-icon" aria-label="Bell">
          <Bell size={26} aria-hidden />
        </button>
      </header>
      <main>
        <div className="a-stand">
          <Cloudy face={face} className="a-him" />
          <p className="a-says a-left t-sec">{t("P2")}</p>
        </div>
        <section className="a-today">
          <h2 className="t-sec">{t("P3")}</h2>
          <div className="a-card">
            <Cards t={t} />
            <p className="t-small muted">{t("P9")}</p>
            <Button onClick={start}>{t("P10")}</Button>
          </div>
        </section>
        <section className="a-days">
          <h2 className="t-sec">{t("P11")}</h2>
          <Week t={t} lang={lang} today={plays ? "done" : "now"} plays={plays} />
        </section>
      </main>
    </div>
  );
}

export function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  const icon = { child: true, kind: "second", className: "a-sq" } as const;
  return (
    <div className="dx-screen a-game">
      <header>
        <Button {...icon} label="Back">
          <ArrowLeft size={34} aria-hidden />
        </Button>
        <span className="a-steps" aria-hidden>
          {[0, 1].map((i) => (
            <svg key={i} viewBox="0 0 20 20" data-x="done">
              <path d="M6 14 L14 6" stroke="var(--d-stitch)" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          ))}
          <i data-x="now" />
          <i />
          <i />
        </span>
        <Button {...icon} label="Pause">
          <Pause size={34} aria-hidden />
        </Button>
      </header>
      <main>
        <div className="a-prompt">
          <Button child className="a-sq" label={t("C2")} onClick={listen}>
            <Volume2 size={34} aria-hidden />
          </Button>
          <Fit className="t-child">{t("C1")}</Fit>
        </div>
        <div className="a-tiles">
          {PICTURES.map((id) => (
            <ChildTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
          ))}
        </div>
        <div className="a-foot">
          <Cloudy face={right ? "glad" : listening ? "listening" : "calm"} look={1} className="a-him" />
          {right && (
            <div className="a-after">
              <p className="a-says a-left t-sec" role="status">
                {t("C3")}
              </p>
              <Button child onClick={next}>
                {t("C4")}
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
