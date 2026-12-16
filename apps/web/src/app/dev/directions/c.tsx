"use client";

import { type CSSProperties, type ReactNode } from "react";
import { Check, Gamepad2, Hand, Pause } from "lucide-react";
import { ItemArt } from "@/components/ItemArt";
import type { Lang } from "@/lib/i18n";
import { Child, Landing, Parent } from "./c-screens";
import { Aloud, useLook, WEEK, type BtnProps, type Kit, type TileProps } from "./shared";
import { WEEKDAYS, type Say } from "./texts";

// Direction C, "Big Cloud" (D1-directions.md part 4). Cloudy asks, the buttons are the answers: speech bubbles with one
// small corner.

export function Button({ kind = "main", state, child, icon, label, className = "", onClick, children }: BtnProps) {
  return (
    <button type="button" className={`${kind === "quiet" ? "c-quiet" : "c-reply"} t-btn ${child ? "c-big" : ""} ${className}`} data-kind={kind} data-state={state} disabled={state === "disabled"} aria-label={label} onClick={onClick}>
      {state === "done" && <Check size={22} strokeWidth={3} aria-hidden />}
      {icon}
      {children && <span>{children}</span>}
    </button>
  );
}

// ---------- Cloudy: he is the page ----------
const PHONE = "M-20 86 A52 52 0 0 1 72 66 A92 92 0 0 1 236 58 A52 52 0 0 1 330 74 A50 50 0 0 1 420 96";
const DESK = "M-40 196 A135 135 0 0 1 200 158 A130 130 0 0 1 430 126 A300 300 0 0 1 900 120 A160 160 0 0 1 1180 150 A170 170 0 0 1 1480 204";

type Face = { face?: string; eyes?: CSSProperties };
/** The humps with his face, as wide as their box. Below them the sheet goes on in the same colour. */
export function Humps({ wide, face = "calm", eyes, className = "" }: Face & { wide?: boolean; className?: string }) {
  const line = { stroke: "var(--d-ink)", strokeLinecap: "round", fill: "none" } as const;
  const look = face === "glad" ? "glad" : face === "resting" ? "resting" : "calm";
  const draw = wide
    ? {
        glad: <path d="M610 100 Q628 72 646 100 M682 100 Q700 72 718 100" strokeWidth="11" {...line} />,
        resting: <path d="M612 94 H644 M684 94 H716" strokeWidth="9" {...line} />,
        calm: (
          <g className="c-look" fill="var(--d-ink)">
            <ellipse cx="628" cy="92" rx="15" ry="23" />
            <ellipse cx="700" cy="92" rx="15" ry="23" />
          </g>
        ),
        mouth: look === "glad" ? <path d="M638 132 Q664 166 690 132" strokeWidth="8" {...line} /> : <path d="M644 136 Q664 154 684 136" strokeWidth="8" {...line} />,
        cheeks: [584, 744].map((x) => <ellipse key={x} cx={x} cy="128" rx="17" ry="11" fill="var(--d-cheek)" />),
      }
    : {
        glad: <path d="M124 60 Q134 45 144 60 M164 60 Q174 45 184 60" strokeWidth="6" {...line} />,
        resting: <path d="M125 58 H143 M165 58 H183" strokeWidth="5" {...line} />,
        calm: (
          <g className="c-look" fill="var(--d-ink)">
            <ellipse cx="134" cy="56" rx="8" ry="12" />
            <ellipse cx="174" cy="56" rx="8" ry="12" />
          </g>
        ),
        mouth: look === "glad" ? <path d="M140 76 Q154 94 168 76" strokeWidth="4.5" {...line} /> : <path d="M144 78 Q154 87 164 78" strokeWidth="4.5" {...line} />,
        cheeks: [112, 196].map((x) => <ellipse key={x} cx={x} cy="76" rx="9" ry="6" fill="var(--d-cheek)" />),
      };
  return (
    <svg viewBox={wide ? "0 0 1440 260" : "0 0 390 120"} className={`c-humps ${wide ? "c-wide" : "c-narrow"} ${className}`} style={eyes} aria-hidden>
      <path d={`${wide ? DESK : PHONE} V${wide ? 262 : 122} H${wide ? -40 : -20} Z`} fill="var(--d-cloud)" />
      <path d={wide ? DESK : PHONE} fill="none" stroke="var(--d-moonEdge)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      <g data-eyes className="c-eyes">
        {draw[look]}
      </g>
      {draw.mouth}
      {look === "glad" && draw.cheeks}
    </svg>
  );
}

/** Phone and desktop drawing; the CSS shows the one that fits. */
export const Cloudy = (p: Face) => (
  <>
    <Humps {...p} />
    <Humps {...p} wide />
  </>
);

/** The small one, for badges and the week: always on a sky colour. */
export const Small = ({ face = true }: { face?: boolean }) => (
  <svg viewBox="0 0 96 72" className="c-small" aria-hidden>
    <path d="M22 60 A15 15 0 0 1 14 34 A15 15 0 0 1 34 18 A16 16 0 0 1 62 16 A15 15 0 0 1 82 34 A15 15 0 0 1 74 60 Z" fill="var(--d-smallBody)" />
    {face && (
      <>
        <ellipse cx="40" cy="38" rx="3.2" ry="4.8" fill="var(--d-smallFace)" />
        <ellipse cx="56" cy="38" rx="3.2" ry="4.8" fill="var(--d-smallFace)" />
        <path d="M43 47 Q48 51 53 47" stroke="var(--d-smallFace)" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </>
    )}
  </svg>
);

// ---------- Card and week ----------
export function Cards({ t }: { t: Say }) {
  const card = (c: string, icon: ReactNode, tag: string, title: string, min: string) => (
    <div className="c-card" style={{ background: `var(--d-${c})` }}>
      {icon}
      <span className="c-what">
        <span className="t-small muted">{tag}</span>
        <span className="t-card">{title}</span>
      </span>
      <span className="t-small">{min}</span>
    </div>
  );
  return (
    <div className="c-cards">
      {card("sunriseTint", <Hand size={28} aria-hidden />, t("P4"), t("P5"), t("P8a"))}
      {card("noonTint", <Gamepad2 size={28} aria-hidden />, t("P6"), t("P7"), t("P8b"))}
    </div>
  );
}

export function Week({ t, lang, today = "now" }: { t: Say; lang: Lang; today?: "now" | "done" }) {
  return (
    <ol className="c-week">
      {WEEK.map((d, i) => {
        const look = d === "today" && today === "done" ? "done" : d;
        return (
          <li key={i} data-day={look} data-today={d === "today" || undefined}>
            <span className="c-dot">
              {look === "done" && <Small face={false} />}
              {look === "paused" && <Pause size={18} aria-hidden />}
            </span>
            <span className="c-day">{WEEKDAYS[lang][i]}</span>
            <Aloud>{t(look === "today" ? "P3" : look)}</Aloud>
          </li>
        );
      })}
    </ol>
  );
}

export function ChildTile({ id, label, state, onClick }: TileProps) {
  return (
    <button type="button" className="c-tile" data-state={state} disabled={state === "tried" || state === "faded"} aria-label={label} onClick={onClick}>
      <ItemArt id={id} size="var(--art)" />
    </button>
  );
}

function Motion({ t }: { t: Say }) {
  const { bind, eyes } = useLook([0, 0], 600);
  return (
    <div className="c-demo" {...bind}>
      <p className="t-sec">{t("P1")}</p>
      <div className="c-cloud c-rises">
        <Humps eyes={eyes} />
        <div className="c-sheet">
          <p className="t-card">{t("L9")}</p>
          <Button>{t("L6")}</Button>
        </div>
      </div>
    </div>
  );
}

export const KIT_C: Kit = {
  name: "Big Cloud",
  line: "Cloudy is the page: one huge cloud in a flat, strong sky.",
  feel: "He rises into the sky and carries everything you need today. No shadows, no frames, no small decorations: only big shapes, big words and two eyes that look at what you press.",
  Button,
  Cards,
  Week,
  ChildTile,
  tileStates: [
    ["", "at rest"],
    ["pressed", "pressed"],
    ["hold", "hold to choose"],
    ["hint", "hint, sun fades in twice"],
    ["hint-still", "hint, still version"],
    ["tried", "tried"],
    ["right", "right"],
    ["faded", "faded"],
    ["scan", "scan highlight"],
  ],
  Cloudy: ({ face }) =>
    face === "small" ? (
      <span className="c-badge">
        <Small />
      </span>
    ) : (
      <span className="c-face">
        <Humps face={face} />
      </span>
    ),
  faces: ["calm", "glad", "resting", "small"],
  motion: "Cloudy rises",
  Motion,
  Landing,
  Parent,
  Child,
};
