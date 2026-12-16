"use client";

import { useState } from "react";
import { ArrowLeft, Bell, CalendarCheck, Ellipsis, Gamepad2, Globe, HeartPulse, House, Menu, Pause, Volume2 } from "lucide-react";
import { Button, Cards, ChildTile, Cloudy, Week } from "./c";
import { Fit, PICTURES, useLook, useMoment, useRound, type MockProps } from "./shared";

// The three mock screens of direction C (D1-directions.md C10).

export function Landing({ t }: MockProps) {
  const { bind, eyes } = useLook([0, 0], 600);
  return (
    <div className="dx-screen c-land" {...bind}>
      <header className="c-bar">
        <span className="c-word">FlexiKeys</span>
        <nav>
          <button type="button" className="c-link desk">
            {t("L1")}
          </button>
          <button type="button" className="c-icon" aria-label="Oʻzbekcha, Русский, English">
            <Globe size={26} aria-hidden />
          </button>
          <button type="button" className="c-link desk">
            {t("L2")}
          </button>
          <button type="button" className="c-icon phone" aria-label="Menu">
            <Menu size={26} aria-hidden />
          </button>
        </nav>
      </header>
      <main>
        <div className="c-copy">
          <p className="t-small">{t("L3")}</p>
          <Fit className="t-land">{t("L4")}</Fit>
          <p className="t-text">{t("L5")}</p>
        </div>
        <div className="c-cloud c-rises">
          <Cloudy eyes={eyes} />
          <div className="c-sheet">
            <p className="t-card">{t("L9")}</p>
            <div className="c-go">
              <Button>{t("L6")}</Button>
              <Button kind="second">{t("L7")}</Button>
            </div>
            <p className="t-small muted">{t("L8")}</p>
          </div>
        </div>
      </main>
    </div>
  );
}

export function Parent({ t, lang, play }: MockProps) {
  const [started, setStarted] = useState(false);
  const { bind, eyes } = useLook([0, 0], 600);
  const start = () => setStarted(true);
  useMoment(start, 900, play);
  const item = (Icon: typeof House, key: "overview" | "games" | "exercises" | "plan" | "more", on = false) => (
    <button type="button" aria-current={on ? "page" : undefined}>
      <span className="c-nav-icon">
        <Icon size={24} aria-hidden />
      </span>
      {t(key)}
    </button>
  );
  return (
    <div className="dx-screen c-home" {...bind}>
      <nav className="c-nav">
        <span className="c-word desk">FlexiKeys</span>
        {item(House, "overview", true)}
        {item(Gamepad2, "games")}
        {item(HeartPulse, "exercises")}
        {item(CalendarCheck, "plan")}
        {item(Ellipsis, "more")}
      </nav>
      <header className="c-bar">
        <h1 className="c-hello">{t("P1")}</h1>
        <button type="button" className="c-icon" aria-label="Bell">
          <Bell size={26} aria-hidden />
        </button>
      </header>
      <main className="c-cloud c-rises">
        <Cloudy face={started ? "glad" : "calm"} eyes={eyes} />
        <div className="c-sheet">
          <h2 className="t-page">{t("P2")}</h2>
          <section className="c-today">
            <Cards t={t} />
            <p className="t-small muted">{t("P9")}</p>
            <Button onClick={start}>{t("P10")}</Button>
          </section>
          <section className="c-days">
            <h2 className="t-sec">{t("P11")}</h2>
            <Week t={t} lang={lang} today={started ? "done" : "now"} />
          </section>
        </div>
      </main>
    </div>
  );
}

export function Child({ t, play }: MockProps) {
  const { right, pick, stateOf, listen, next } = useRound(play);
  const { bind, eyes } = useLook([0, 0], 600);
  const icon = { child: true, kind: "second", className: "c-sq" } as const;
  return (
    <div className="dx-screen c-game" {...bind}>
      <header>
        <Button {...icon} label="Back" icon={<ArrowLeft size={34} aria-hidden />} />
        <span className="c-steps" aria-hidden>
          <i data-x="done" />
          <i data-x="done" />
          <i data-x="now" />
          <i />
          <i />
        </span>
        <Button {...icon} label="Pause" icon={<Pause size={34} aria-hidden />} />
      </header>
      <main>
        <div className="c-prompt">
          <Button child className="c-sq" label={t("C2")} onClick={listen} icon={<Volume2 size={34} aria-hidden />} />
          <Fit className="t-child">{t("C1")}</Fit>
        </div>
        <div className="c-tiles">
          {PICTURES.map((id) => (
            <ChildTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
          ))}
        </div>
      </main>
      <div className="c-cloud c-peek" data-up={right || undefined}>
        <Cloudy face={right ? "glad" : "calm"} eyes={eyes} />
        <div className="c-sheet" />
        {right && (
          <>
            <p className="c-well t-page" role="status">
              {t("C3")}
            </p>
            <Button child className="c-next" onClick={next}>
              {t("C4")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
