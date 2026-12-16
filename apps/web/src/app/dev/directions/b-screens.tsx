"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Bell, CalendarCheck, Ellipsis, Gamepad2, Globe, HeartPulse, House, Menu, Pause, Volume2 } from "lucide-react";
import { Button, ChildTile, Cloudy, IconKey, Plates, seen, toy, useTray, wave, Week } from "./b";
import { Fit, PICTURES, useLook, useMoment, useRound, type MockProps } from "./shared";

// The three mock screens of direction B (D1-directions.md B10).

export function Landing({ t }: MockProps) {
  const { box, face, eyes, bind } = useTray([0, 1]);
  return (
    <div className="dx-screen b-land">
      <header className="b-bar">
        <span className="b-word">FlexiKeys</span>
        <nav>
          <button type="button" className="b-link desk">
            {t("L1")}
          </button>
          <IconKey label="Oʻzbekcha, Русский, English">
            <Globe size={22} aria-hidden />
          </IconKey>
          <button type="button" className="b-link desk">
            {t("L2")}
          </button>
          <IconKey label="Menu" className="phone">
            <Menu size={22} aria-hidden />
          </IconKey>
        </nav>
      </header>
      <main>
        <div className="b-copy">
          <p className="t-small muted">{t("L3")}</p>
          <Fit className="t-land">{t("L4")}</Fit>
          <p className="t-text b-lead">{t("L5")}</p>
          <p className="t-small muted b-note">{t("L8")}</p>
        </div>
        <div className="b-stage" ref={box} {...bind}>
          <div className="b-stand">
            <p className="b-plate b-says">{t("L9")}</p>
            <Cloudy face={face} eyes={eyes} className="b-him" />
          </div>
          <div className="b-tray">
            <Button>{t("L6")}</Button>
            <Button kind="second">{t("L7")}</Button>
            <div className="b-toys phone">{[toy("cream", "hand"), toy("sky", "voice"), toy("lilac", "games"), toy("pink", "heart"), toy("lime", "shapes"), toy(undefined, "video"), toy("aqua"), toy("cream")]}</div>
            <div className="b-toys desk">
              {[toy("cream", "hand"), toy("sky", "voice"), toy(undefined, "video"), toy("pink", "heart"), toy("lime", "shapes"), toy("lilac", "games"), toy("aqua"), toy("cream"), toy("sky"), toy("pink")]}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function Parent({ t, lang, play }: MockProps) {
  const box = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const [face, setFace] = useState("ready");
  const { bind, eyes } = useLook([-0.6, 0.8]);
  const start = () => {
    const days = seen(box.current, ".b-light");
    setStarted(true);
    const at = wave(days[2], days, seen(box.current, ".b-cloudy")[0]);
    setTimeout(() => setFace("glad"), at);
  };
  useMoment(start, 700, play);
  const item = (Icon: typeof House, key: "overview" | "games" | "exercises" | "plan" | "more", on = false) => (
    <button type="button" aria-current={on ? "page" : undefined}>
      <span className="b-nav-key">
        <Icon size={24} aria-hidden />
      </span>
      {t(key)}
    </button>
  );
  return (
    <div className="dx-screen b-home" ref={box} {...bind}>
      <nav className="b-nav">
        <span className="b-word desk">FlexiKeys</span>
        {item(House, "overview", true)}
        {item(Gamepad2, "games")}
        {item(HeartPulse, "exercises")}
        {item(CalendarCheck, "plan")}
        {item(Ellipsis, "more")}
      </nav>
      <header className="b-bar">
        <h1 className="b-hello">{t("P1")}</h1>
        <IconKey label="Bell">
          <Bell size={22} aria-hidden />
        </IconKey>
      </header>
      <main>
        <div className="b-stand">
          <p className="b-plate b-says t-sec">{t("P2")}</p>
          <Cloudy face={face} eyes={eyes} className="b-him" />
        </div>
        <section className="b-tray">
          <h2 className="t-sec">{t("P3")}</h2>
          <Plates t={t} />
          <p className="t-small muted">{t("P9")}</p>
          <Button onClick={start}>{t("P10")}</Button>
        </section>
        <section className="b-days">
          <h2 className="t-sec">{t("P11")}</h2>
          <Week t={t} lang={lang} today={started ? "done" : "now"} />
        </section>
      </main>
    </div>
  );
}

export function Child({ t, play }: MockProps) {
  const { right, listening, pick, stateOf, listen, next } = useRound(play);
  const { bind, eyes } = useLook([0.4, -0.9]);
  const face = right ? "glad" : listening ? "listening" : "ready";
  return (
    <div className="dx-screen b-game" {...bind}>
      <header>
        <IconKey child label="Back">
          <ArrowLeft size={34} aria-hidden />
        </IconKey>
        <span className="b-steps" aria-hidden>
          <i data-x="done" />
          <i data-x="done" />
          <i data-x="now" />
          <i />
          <i />
        </span>
        <IconKey child label="Pause">
          <Pause size={34} aria-hidden />
        </IconKey>
      </header>
      <main>
        <div className="b-prompt">
          <IconKey child c="sky" label={t("C2")} onClick={listen}>
            <Volume2 size={34} aria-hidden />
          </IconKey>
          <Fit className="t-child">{t("C1")}</Fit>
        </div>
        <div className="b-stand desk">
          {right && (
            <p className="b-plate b-says t-sec" role="status">
              {t("C3")}
            </p>
          )}
          <Cloudy face={face} eyes={eyes} className="b-him" />
        </div>
        <div className="b-tray">
          {PICTURES.map((id) => (
            <ChildTile key={id} id={id} label={t(id)} state={stateOf(id)} onClick={() => pick(id)} />
          ))}
        </div>
        <div className="b-foot">
          <Cloudy face={face} eyes={eyes} className="b-him phone" />
          {right && (
            <div className="b-after">
              <p className="b-plate b-says b-left t-sec phone" role="status">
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
