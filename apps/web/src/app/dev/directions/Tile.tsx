"use client";

import { useState, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import type { Kit } from "./shared";
import { LANGS, text, type Say } from "./texts";
import { contrast, hex, SWATCHES, type Dir } from "./tokens";

// The style tile: the same page for A, B and C, in the order of D1-directions.md 1.6.

const STATES = [undefined, "hover", "pressed", "focus", "disabled", "done"];

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="dx-part">
    <h2 className="t-sec">{title}</h2>
    {children}
  </section>
);

export function Tile({ d, kit, dark, t, lang }: { d: Dir; kit: Kit; dark: boolean; t: Say; lang: Lang }) {
  const { Button, Cards, Week, ChildTile, Cloudy, Motion } = kit;
  const [turn, setTurn] = useState(0);
  return (
    <main className="dx-tile">
      <header>
        <h1 className="t-land">{kit.name}</h1>
        <p className="t-card">{kit.line}</p>
        <p className="t-text">{kit.feel}</p>
      </header>

      <Part title="Colours">
        <ul className="dx-swatches">
          {SWATCHES[d].map((s) => (
            <li key={s.name} style={{ background: `var(--d-${s.name})`, color: `var(--d-${s.with})` }}>
              <b className="t-small">{s.name}</b>
              <span>{hex(d, s.name, dark)}</span>
              <span>
                {contrast(hex(d, s.name, dark), hex(d, s.with ?? "ink", dark))}:1 {s.with}
              </span>
              <span>{s.note}</span>
            </li>
          ))}
        </ul>
      </Part>

      <Part title="Type">
        <div className="dx-type">
          {LANGS.map((l) => (
            <div key={l} lang={l}>
              <p className="t-page">{text(l)("L4")}</p>
              <p className="t-child">{text(l)("C1")}</p>
              <p className="t-text">{text(l)("L5")}</p>
            </div>
          ))}
        </div>
        <p className="t-page" lang="uz">
          oʻ gʻ maʼlumot
        </p>
        <p className="t-text" lang="uz">
          oʻ gʻ maʼlumot
        </p>
      </Part>

      <Part title="Buttons">
        <div className="dx-states">
          {(["main", "second"] as const).map((kind) =>
            STATES.map((s) => (
              <figure key={`${kind}-${s}`}>
                <Button kind={kind} state={s}>
                  {t(kind === "main" ? "L6" : "L7")}
                </Button>
                <figcaption className="t-small">{s ?? `${kind}, at rest`}</figcaption>
              </figure>
            )),
          )}
          <figure>
            <Button kind="quiet">{t("L2")}</Button>
            <figcaption className="t-small">quiet</figcaption>
          </figure>
          <figure>
            <Button child>{t("C4")}</Button>
            <figcaption className="t-small">main, child screens</figcaption>
          </figure>
        </div>
      </Part>

      <Part title="Card">
        <div className="dx-card">
          <Cards t={t} />
        </div>
      </Part>

      <Part title="Week">
        <Week t={t} lang={lang} />
        <p className="t-small dx-note">Today done:</p>
        <Week t={t} lang={lang} today="done" />
      </Part>

      <Part title="Child tile">
        <div className="dx-tiles dx-child">
          {kit.tileStates.map(([state, note]) => (
            <figure key={state}>
              <ChildTile id="apple" label={t("apple")} state={state || undefined} />
              <figcaption className="t-small">{note}</figcaption>
            </figure>
          ))}
        </div>
      </Part>

      <Part title="Cloudy">
        <div className="dx-faces">
          {kit.faces.map((f) => (
            <figure key={f}>
              <Cloudy face={f} />
              <figcaption className="t-small">{f}</figcaption>
            </figure>
          ))}
        </div>
      </Part>

      <Part title={`The one standout motion: ${kit.motion}`}>
        <div className="dx-motion">
          <Motion key={turn} t={t} />
        </div>
        <button type="button" className="dx-again" onClick={() => setTurn((n) => n + 1)}>
          Play again
        </button>
      </Part>
    </main>
  );
}
