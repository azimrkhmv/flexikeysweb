"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Bell, CalendarCheck, Ellipsis, Gamepad2, Globe, HeartPulse, House, Menu, Pause, Play, Volume2 } from "lucide-react";
import { Button, ChildTile, Hero, hop, IconButton, Logo, Rows, Sky, useHello, Week } from "./d";
import { Fit, PICTURES, useMoment, useRound, type MockProps } from "./shared";

// The three mock screens of direction D, "Today, tidied" (D1-directions.md part 4a). Cloudy comes first on each of them.

export function Landing({ t }: MockProps) {
  const { box, face } = useHello(500);
  return (
    <div className="d-land" ref={box}>
      <Sky kind="land" />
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
          <div className="d-scene">
            <Hero face={face} wave />
            <p className="d-says t-card">{t("L9")}</p>
          </div>
          <div className="d-sheet">
            <p className="t-small d-about">{t("L3")}</p>
            <Fit className="t-land">{t("L4")}</Fit>
            <p className="t-text d-lead">{t("L5")}</p>
            <div className="d-do">
              <Button>{t("L6")}</Button>
              <Button kind="second" icon={<Play size={20} aria-hidden />}>
                {t("L7")}
              </Button>
            </div>
            <p className="t-small d-note">{t("L8")}</p>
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
      <div className="d-band">
        <Sky kind="home" />
      </div>
      <div className="d-in">
        <header>
          <Fit className="t-page">{t("P1")}</Fit>
          <IconButton label="Bell">
            <Bell size={22} aria-hidden />
          </IconButton>
        </header>
        <main>
          <div className="d-scene">
            <Hero face={started ? "glad" : "calm"} />
            <p className="d-says t-sec">{t("P2")}</p>
          </div>
          <section className="d-card d-today">
            <h2 className="t-sec">{t("P3")}</h2>
            <Rows t={t} />
            <div className="d-go">
              <p className="t-small muted">{t("P9")}</p>
              <Button onClick={start}>{t("P10")}</Button>
            </div>
          </section>
          <section className="d-card d-days">
            <h2 className="t-sec">{t("P11")}</h2>
            <Week t={t} lang={lang} today={started ? "done" : "now"} />
          </section>
        </main>
      </div>
    </div>
  );
}

export function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  return (
    <>
      <Sky kind="child" />
      <div className="dx-screen d-game">
        <header>
          <IconButton child label="Back">
            <ArrowLeft size={34} aria-hidden />
          </IconButton>
          <IconButton child label="Pause">
            <Pause size={34} aria-hidden />
          </IconButton>
        </header>
        <main>
          <div className="d-top">
            <Hero face={right ? "glad" : listening ? "listening" : "calm"} />
            <div className="d-says d-ask">
              <Button child className="d-icon" label={t("C2")} onClick={listen}>
                <Volume2 size={34} aria-hidden />
              </Button>
              {/* The prompt and "Nice work!" take turns in the same place, so nothing moves. */}
              <div role="status">
                <Fit className="t-child">{t(right ? "C3" : "C1")}</Fit>
              </div>
            </div>
          </div>
          <div className="d-tiles">
            {PICTURES.map((id) => (
              <ChildTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
            ))}
          </div>
          <div className="d-foot">
            <span className="d-steps" aria-hidden>
              <i data-x="done" />
              <i data-x="done" />
              <i data-x="now" />
              <i />
              <i />
            </span>
            {right && (
              <Button child onClick={next}>
                {t("C4")}
              </Button>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
