"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Bell, CalendarCheck, Ellipsis, Gamepad2, Globe, HeartPulse, House, Menu, Pause, Play, Volume2 } from "lucide-react";
import { Button, ChildTile, Cloudy, Hills, hop, IconButton, Logo, Rows, Sky, useHello, Week } from "./d";
import { Fit, PICTURES, useMoment, useRound, type MockProps } from "./shared";

// The three mock screens of direction D, "Today, tidied" (D1-directions.md part 4a).

export function Landing({ t }: MockProps) {
  const { box, face } = useHello(500);
  return (
    <div className="d-land" ref={box}>
      <Sky />
      <div className="dx-screen">
        <header className="d-bar">
          <Logo />
          <nav>
            <button type="button" className="d-link desk">
              {t("L1")}
            </button>
            <IconButton label="Oʻzbekcha, Русский, English">
              <Globe size={22} aria-hidden />
            </IconButton>
            <button type="button" className="d-link desk">
              {t("L2")}
            </button>
            <IconButton label="Menu" className="phone">
              <Menu size={22} aria-hidden />
            </IconButton>
          </nav>
        </header>
        <main>
          <div className="d-copy">
            <p className="t-small d-about">{t("L3")}</p>
            <Fit className="t-land">{t("L4")}</Fit>
            <p className="t-text muted">{t("L5")}</p>
            <div className="d-do">
              <Button>{t("L6")}</Button>
              <Button kind="second" icon={<Play size={20} aria-hidden />}>
                {t("L7")}
              </Button>
            </div>
            <p className="t-small muted">{t("L8")}</p>
          </div>
          <div className="d-scene">
            <p className="d-says t-card">{t("L9")}</p>
            <Cloudy face={face} className="d-him" />
          </div>
        </main>
      </div>
    </div>
  );
}

export function Parent({ t, lang, play }: MockProps) {
  const box = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const start = () => {
    setStarted(true);
    hop(box.current);
  };
  useMoment(start, 700, play);
  const item = (Icon: typeof House, key: "overview" | "games" | "exercises" | "plan" | "more", on = false) => (
    <button type="button" aria-current={on ? "page" : undefined}>
      <Icon size={24} aria-hidden />
      {t(key)}
    </button>
  );
  return (
    <div className="dx-screen d-home" ref={box}>
      <nav className="d-nav">
        <Logo className="desk" />
        {item(House, "overview", true)}
        {item(Gamepad2, "games")}
        {item(HeartPulse, "exercises")}
        {item(CalendarCheck, "plan")}
        {item(Ellipsis, "more")}
      </nav>
      <header>
        <Fit className="t-page">{t("P1")}</Fit>
        <IconButton label="Bell">
          <Bell size={22} aria-hidden />
        </IconButton>
      </header>
      <main>
        <div className="d-hello">
          <Cloudy face={started ? "glad" : "calm"} className="d-him" />
          <p className="d-says t-sec">{t("P2")}</p>
        </div>
        <section className="d-card">
          <h2 className="t-sec">{t("P3")}</h2>
          <Rows t={t} />
          <p className="t-small muted">{t("P9")}</p>
          <Button onClick={start}>{t("P10")}</Button>
        </section>
        <section className="d-days">
          <h2 className="t-sec">{t("P11")}</h2>
          <Week t={t} lang={lang} today={started ? "done" : "now"} />
        </section>
      </main>
    </div>
  );
}

export function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  return (
    <>
      <Hills />
      <div className="dx-screen d-game">
        <header>
          <IconButton child label="Back">
            <ArrowLeft size={34} aria-hidden />
          </IconButton>
          <span className="d-steps" aria-hidden>
            <i data-x="done" />
            <i data-x="done" />
            <i data-x="now" />
            <i />
            <i />
          </span>
          <IconButton child label="Pause">
            <Pause size={34} aria-hidden />
          </IconButton>
        </header>
        <main>
          <div className="d-prompt">
            <Button child className="d-icon" label={t("C2")} onClick={listen}>
              <Volume2 size={34} aria-hidden />
            </Button>
            <Fit className="t-child">{t("C1")}</Fit>
          </div>
          <div className="d-tiles">
            {PICTURES.map((id) => (
              <ChildTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
            ))}
          </div>
          <div className="d-foot">
            <Cloudy face={right ? "glad" : listening ? "listening" : "calm"} className="d-him" />
            {right && (
              <div className="d-after">
                <p className="d-says t-sec" role="status">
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
    </>
  );
}
