"use client";

import { useState } from "react";
import { KIT_A } from "./a";
import { KIT_B } from "./b";
import { KIT_C } from "./c";
import { KIT_D } from "./d";
import { text } from "./texts";
import { Tile } from "./Tile";
import { addressOf, CHOICES, type View } from "./view";

// B173 D1: the three draft directions and today's look (D) side by side, for Bekzod's choice. The bar is English on purpose, like /dev/design.

const KITS = { a: KIT_A, b: KIT_B, c: KIT_C, d: KIT_D };
const LABELS: Record<string, string> = { a: "A Quroq", b: "B Soft Keys", c: "C Big Cloud", d: "D Today, tidied", tile: "style tile", on: "motion on", off: "motion off" };

function Mock({ v }: { v: View }) {
  const kit = KITS[v.d];
  const t = text(v.l, v.long);
  // D uses the real Cloudy and the real soft shadows, so its mock carries the site's own colour scheme.
  const site = v.d === "d" ? { "data-scheme": "sky_soft", "data-mode": v.m } : {};
  const Screen = { landing: kit.Landing, parent: kit.Parent, child: kit.Child };
  return (
    <div className={`dx dx-${v.d} ${v.s === "child" ? "dx-child" : ""}`} data-dark={v.m === "dark" || undefined} data-still={v.motion === "off" || undefined} lang={v.l} {...site}>
      {v.s === "tile" ? <Tile d={v.d} kit={kit} dark={v.m === "dark"} t={t} lang={v.l} /> : <Choose C={Screen[v.s]} t={t} v={v} />}
    </div>
  );
}
const Choose = ({ C, t, v }: { C: (typeof KIT_A)["Landing"]; t: ReturnType<typeof text>; v: View }) => <C t={t} lang={v.l} play={v.play} />;

export function Directions({ first }: { first: View }) {
  const [v, setV] = useState(first);
  const [turn, setTurn] = useState(0);
  if (v.bare) return <Mock v={v} />;

  const go = (next: View) => {
    setV(next);
    setTurn((n) => n + 1);
    window.history.replaceState(null, "", addressOf({ ...next, play: false }));
  };
  return (
    <>
      <nav className="dx-bar" aria-label="What to show">
        {(Object.keys(CHOICES) as (keyof typeof CHOICES)[]).map((k) => (
          <div key={k} role="group" aria-label={k}>
            {CHOICES[k].map((c) => (
              <button key={c} type="button" aria-pressed={v[k] === c} onClick={() => go({ ...v, [k]: c, play: false })}>
                {LABELS[c] ?? c}
              </button>
            ))}
          </div>
        ))}
        <button type="button" onClick={() => go({ ...v, play: true })}>
          play the motion again
        </button>
      </nav>
      {v.w === "phone" ? (
        <div className="dx-desk">
          <iframe key={turn} title="Phone, 390 by 844" width={390} height={844} src={addressOf({ ...v, bare: true })} />
        </div>
      ) : (
        <Mock key={turn} v={v} />
      )}
    </>
  );
}
