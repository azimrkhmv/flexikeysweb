"use client";

import { useState, type ReactNode } from "react";
import { Check, Gamepad2, Hand, Heart, Pause } from "lucide-react";
import { ItemArt } from "@/components/ItemArt";
import type { Lang } from "@/lib/i18n";
import { Child, Landing, Parent } from "./a-screens";
import { Aloud, useMoment, WEEK, type BtnProps, type Kit, type TileProps } from "./shared";
import { WEEKDAYS, type Say } from "./texts";

// Direction A, "Quroq" (D1-directions.md part 2). Running stitch = press me; four corner stitches = sewn on; an empty
// dashed outline = a place that is still waiting.

/** Four corner stitches, clockwise from the top left. */
export const Sewn = () => (
  <span className="a-sewn" aria-hidden>
    <i />
    <i />
    <i />
    <i />
  </span>
);

export function Button({ kind = "main", state, child, icon, label, className = "", onClick, children }: BtnProps) {
  return (
    <button type="button" className={`${kind === "quiet" ? "a-quiet" : "a-cushion"} t-btn ${child ? "a-big" : ""} ${className}`} data-kind={kind} data-state={state} disabled={state === "disabled"} aria-label={label} onClick={onClick}>
      {state === "done" && <Check size={22} strokeWidth={3} aria-hidden />}
      {icon}
      {children}
      {state === "done" && <Sewn />}
    </button>
  );
}

const CLOTH: Record<string, string> = { S: "saffron", L: "lilac", C: "clay", P: "pistachio", T: "turquoise", B: "blue" };
/** "S", or "T/S": one patch split along the diagonal. */
export const cloth = (code: string) => {
  const [x, y = x] = code.split("/").map((c) => `var(--d-${CLOTH[c]})`);
  return x === y ? x : `linear-gradient(135deg, ${x} 50%, ${y} 50%)`;
};
export const Patch = ({ c, className = "", children }: { c: string; className?: string; children?: ReactNode }) => (
  <span className={`a-patch ${className}`} style={{ background: cloth(c) }}>
    {children}
    <Sewn />
  </span>
);
/** The empty place, and the clay patch that is sewn on (the standout motion). */
export const Place = () => (
  <span className="a-place">
    <Patch c="C" className="a-lands">
      <Heart size={44} aria-hidden />
    </Patch>
  </span>
);

// ---------- Card and week ----------
export function Cards({ t }: { t: Say }) {
  const row = (c: string, icon: ReactNode, tag: string, title: string, min: string) => (
    <div className="a-row">
      <span className="a-chip" style={{ background: cloth(c) }}>
        {icon}
      </span>
      <span className="a-what">
        <span className="t-small muted">{tag}</span>
        <span className="t-card">{title}</span>
      </span>
      <span className="t-small">{min}</span>
    </div>
  );
  return (
    <div className="a-rows">
      {row("C", <Hand size={28} aria-hidden />, t("P4"), t("P5"), t("P8a"))}
      {row("T", <Gamepad2 size={28} aria-hidden />, t("P6"), t("P7"), t("P8b"))}
    </div>
  );
}

const DAYS = ["S", "L", "C", "P", "T", "B", "S"];
export function Week({ t, lang, today = "now", plays = 0 }: { t: Say; lang: Lang; today?: "now" | "done"; plays?: number }) {
  return (
    <ol className="a-week">
      {WEEK.map((d, i) => {
        const look = d === "today" && today === "done" ? "done" : d;
        return (
          <li key={i} data-day={look} data-today={d === "today" || undefined}>
            <span className="a-day">{WEEKDAYS[lang][i]}</span>
            <span className="a-slot">
              {look === "done" && (
                <Patch key={plays} c={DAYS[i]} className={d === "today" && plays ? "a-lands" : ""}>
                  <Check size={22} strokeWidth={3} aria-hidden />
                </Patch>
              )}
              {look === "paused" && <Pause size={20} aria-hidden />}
            </span>
            <Aloud>{t(look === "today" ? "P3" : look)}</Aloud>
          </li>
        );
      })}
    </ol>
  );
}

export function ChildTile({ id, label, state, onClick }: TileProps) {
  return (
    <button type="button" className="a-tile" data-state={state} disabled={state === "tried" || state === "faded"} aria-label={label} onClick={onClick}>
      <ItemArt id={id} size="var(--art)" />
      {state === "right" && <Sewn />}
    </button>
  );
}

// ---------- Cloudy, a sewn felt cloud ----------
const BODY = "M66 182 A42 42 0 0 1 36 108 A40 40 0 0 1 84 56 A44 44 0 0 1 166 50 A40 40 0 0 1 206 110 A42 42 0 0 1 174 182 Z";

/** The drawing ends under his feet (y 203), so his box can simply stand on an edge. `turn`: 1 = the speaker is on his right. */
export function Cloudy({ face = "calm", className = "", look = -1 }: { face?: string; className?: string; look?: number }) {
  const glad = face === "glad";
  const listening = face === "listening";
  const felt = { stroke: "var(--d-feltLine)", strokeWidth: 4, strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 240 203" className={`a-cloudy ${className}`} aria-hidden>
      <g fill="var(--d-feltFoot)" {...felt}>
        <ellipse cx="92" cy="190" rx="17" ry="11" />
        <ellipse cx="148" cy="190" rx="17" ry="11" />
      </g>
      {/* Listening: he leans over, his feet stay. */}
      <g transform={listening ? "rotate(-4 120 182)" : undefined} fill="none" strokeLinecap="round">
        <g fill="var(--d-feltFoot)" {...felt}>
          <rect x="4" y="118" width="44" height="26" rx="13" transform={`rotate(${glad ? 28 : -20} 34 131)`} />
          <rect x="192" y="118" width="44" height="26" rx="13" transform={`rotate(${glad ? -28 : listening ? -40 : 20} 206 131)`} />
        </g>
        <path d={BODY} fill="var(--d-felt)" {...felt} />
        <path d={BODY} transform="translate(14.4 12.96) scale(.88)" stroke="var(--d-thread)" strokeWidth="3" strokeDasharray="9 8" />
        <g transform="translate(70 152) rotate(-8) scale(0.85) translate(-59 -147)">
          <rect x="43" y="131" width="32" height="32" rx="5" fill="var(--d-patch)" />
          <path d="M40 128 L48 136 M78 128 L70 136 M78 166 L70 158 M40 166 L48 158" stroke="var(--d-thread)" strokeWidth="3.5" />
        </g>
        <g fill="var(--d-cheek)">
          <ellipse cx="88" cy="124" rx="9" ry="6" />
          <ellipse cx="164" cy="124" rx="9" ry="6" />
        </g>
        {glad ? (
          <>
            <path d="M96 106 Q104 95 112 106 M140 106 Q148 95 156 106" stroke="var(--d-face)" strokeWidth="4.5" />
            <path d="M110 122 Q126 144 142 122 Z" fill="var(--d-face)" />
            <ellipse cx="126" cy="128" rx="6" ry="3" fill="var(--d-tongue)" />
          </>
        ) : (
          <>
            <g fill="var(--d-face)" transform={listening ? `translate(${3 * look} 0)` : undefined}>
              <ellipse cx="104" cy="104" rx="7.5" ry="10" />
              <ellipse cx="148" cy="104" rx="7.5" ry="10" />
              <circle cx="101.5" cy="100" r="2.6" fill="var(--d-faceLight)" />
              <circle cx="145.5" cy="100" r="2.6" fill="var(--d-faceLight)" />
            </g>
            <path d={listening ? "M118 130 Q126 134 134 130" : "M112 126 Q126 140 140 126"} stroke="var(--d-face)" strokeWidth="4.5" />
          </>
        )}
      </g>
    </svg>
  );
}

function Motion() {
  const [face, setFace] = useState("calm");
  useMoment(() => setFace("glad"), 1400);
  return (
    <div className="a-demo">
      <Cloudy face={face} className="a-c128" />
      <div className="a-quilt">
        <Patch c="S">
          <Hand size={44} aria-hidden />
        </Patch>
        <Place />
        <Patch c="T">
          <Gamepad2 size={44} aria-hidden />
        </Patch>
      </div>
    </div>
  );
}

export const KIT_A: Kit = {
  name: "Quroq",
  line: "A warm patchwork quilt that the family sews, one patch per day.",
  feel: "Bright Uzbek cloth colours on a sunny cotton ground, held by visible stitches. Nothing is ever lost: a day that was not done is simply a patch that is still waiting.",
  Button,
  Cards: ({ t }) => (
    <div className="a-card">
      <Cards t={t} />
    </div>
  ),
  Week,
  ChildTile,
  tileStates: [
    ["", "at rest"],
    ["pressed", "pressed"],
    ["hold", "hold to choose"],
    ["hint", "hint, the stitch fades twice"],
    ["hint-still", "hint, still version"],
    ["tried", "tried"],
    ["right", "right"],
    ["faded", "faded"],
    ["scan", "scan highlight"],
  ],
  Cloudy: ({ face }) => <Cloudy face={face} className="a-c170" />,
  faces: ["calm", "glad", "listening"],
  motion: "the patch is sewn on",
  Motion,
  Landing,
  Parent,
  Child,
};
