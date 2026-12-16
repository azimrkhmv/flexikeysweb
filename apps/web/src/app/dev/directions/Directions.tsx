"use client";

import { useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { KIT_A } from "./a";
import { KIT_B } from "./b";
import { KIT_C } from "./c";
import { KIT_D } from "./d";
import { SCREENS_E } from "./e";
import { SCREENS_F } from "./f";
import { SCREENS_G } from "./g";
import { SCREENS_H } from "./h";
import type { MockProps } from "./shared";
import { StatusBar } from "./soft";
import { text } from "./texts";
import { Tile } from "./Tile";
import { addressOf, CHOICES, isSoft, tidy, type View } from "./view";

// B173 D1: the drafts A to D and the four options after the team's pictures (E to H) side by side, for Bekzod's choice.
// The bar is English on purpose, like /dev/design.

type Screens = Record<"Landing" | "Parent" | "Child", ComponentType<MockProps>>;
const KITS = { a: KIT_A, b: KIT_B, c: KIT_C, d: KIT_D };
const SOFTS: Record<string, Screens> = { e: SCREENS_E, f: SCREENS_F, g: SCREENS_G, h: SCREENS_H };
const LABELS: Record<string, string> = { a: "A Quroq", b: "B Soft Keys", c: "C Big Cloud", d: "D Today", e: "E Fresh", f: "F Buddy", g: "G Dream", h: "H Blossom", all: "all screens", tile: "style tile", on: "motion on", off: "off" };

function Mock({ v }: { v: View }) {
  const t = text(v.l, v.long);
  // D's logo is the small cloud of the real site, which needs the site's own colour scheme.
  const site = v.d === "d" ? { "data-scheme": "sky_soft", "data-mode": v.m } : {};
  const soft = isSoft(v.d);
  const kit = soft ? (SOFTS[v.d] ?? SCREENS_F) : KITS[v.d as keyof typeof KITS];
  const C = { landing: kit.Landing, parent: kit.Parent, child: kit.Child, tile: null, all: null }[v.s];
  return (
    <div className={`dx ${soft ? "dx-soft" : ""} dx-${v.d} ${v.s === "child" ? "dx-child" : ""}`} data-dark={v.m === "dark" || undefined} data-still={v.motion === "off" || undefined} data-frame={v.frame || undefined} data-phone={v.w === "phone" || undefined} lang={v.l} {...site}>
      {v.frame && <StatusBar />}
      {C ? <C t={t} lang={v.l} play={v.play} /> : <Tile d={v.d as keyof typeof KITS} kit={KITS[v.d as keyof typeof KITS]} dark={v.m === "dark"} t={t} lang={v.l} />}
    </div>
  );
}

/** A drawn phone, 390 by 844, that loads the mock without the bar, so the real media queries work. */
const Phone = ({ v }: { v: View }) => (
  <div className="dx-phone">
    <iframe title={`Phone, 390 by 844: ${v.s}`} width={390} height={844} src={addressOf({ ...v, w: "phone", bare: true, frame: isSoft(v.d) })} />
  </div>
);

/** The three phone screens next to each other, as large as the window allows (`--s`), but never too small to read. */
function All({ v }: { v: View }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      const [w, h] = [window.innerWidth, window.innerHeight - el.offsetTop];
      const s = w < 900 ? (w - 40) / 390 : Math.min((w - 150) / 3 / 390, Math.max((h - 56) / 844, 0.7));
      el.style.setProperty("--s", String(Math.min(1, s)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div ref={ref} className={`dx-all dx-${v.d}`} data-dark={v.m === "dark" || undefined} data-bare={v.bare || undefined}>
      {(["landing", "parent", "child"] as const).map((s) => (
        <Phone key={s} v={{ ...v, s }} />
      ))}
    </div>
  );
}

export function Directions({ first }: { first: View }) {
  const [v, setV] = useState(first);
  const [turn, setTurn] = useState(0);
  if (v.bare) return v.s === "all" ? <All v={v} /> : <Mock v={v} />;

  const go = (next: View) => {
    const to = tidy(next);
    setV(to);
    setTurn((n) => n + 1);
    window.history.replaceState(null, "", addressOf({ ...to, play: false }));
  };
  const shown = (k: keyof typeof CHOICES) => !(k === "m" && isSoft(v.d)) && !(k === "w" && v.s === "all");
  return (
    <div className="dx-page">
      <nav className="dx-bar" aria-label="What to show">
        {(Object.keys(CHOICES) as (keyof typeof CHOICES)[]).filter(shown).map((k) => (
          <div key={k} role="group" aria-label={k}>
            {CHOICES[k]
              .filter((c) => !(c === "tile" && isSoft(v.d)) && !(k === "d" && isSoft(c) && !SOFTS[c]))
              .map((c) => (
                <button key={c} type="button" aria-pressed={v[k] === c} onClick={() => go({ ...v, [k]: c, play: false } as View)}>
                  {LABELS[c] ?? c}
                </button>
              ))}
          </div>
        ))}
        <button type="button" onClick={() => go({ ...v, play: true })}>
          play the motion again
        </button>
      </nav>
      {v.s === "all" ? (
        <All key={turn} v={v} />
      ) : v.w === "phone" ? (
        <div key={turn} className="dx-desk">
          <Phone v={v} />
        </div>
      ) : (
        // Its own window, as high as what the bar leaves: the bar never covers or pushes the mock.
        <iframe key={turn} className="dx-wide" title="Desktop" src={addressOf({ ...v, bare: true })} />
      )}
    </div>
  );
}
