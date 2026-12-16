"use client";

import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Gamepad2, Hand, Pause } from "lucide-react";
import { WhiteCloud } from "@/components/Cloudy";
import { ItemArt } from "@/components/ItemArt";
import { Child, Landing, Parent } from "./d-screens";
import { Aloud, isStill, useMoment, WEEK, type BtnProps, type Kit, type TileProps } from "./shared";
import { WEEKDAYS, type Say } from "./texts";
import type { Lang } from "@/lib/i18n";

// Direction D, "Today, tidied" (D1-directions.md part 4a): the FlexiKeys of today (blue sky, white Cloudy, Fredoka, blue
// buttons) around one idea: Cloudy in front of the morning sun, always in the upper half of the screen.

export function Button({ kind = "main", state, child, icon, label, className = "", onClick, children }: BtnProps) {
  return (
    <button type="button" className={`${kind === "quiet" ? "d-quiet" : "d-btn"} t-btn ${child ? "d-big" : ""} ${className}`} data-kind={kind} data-state={state} disabled={state === "disabled"} aria-label={label} onClick={onClick}>
      {state === "done" && <Check size={22} strokeWidth={3} aria-hidden />}
      {icon}
      {children}
    </button>
  );
}

/** A round white button with a picture: 48 px, or 76 px on the child's screens. */
export function IconButton({ label, child, className = "", onClick, children }: { label: string; child?: boolean; className?: string; onClick?: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`d-btn d-icon ${child ? "d-big" : ""} ${className}`} data-kind="second" aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}

/** Today's logo: the small white cloud and the two-colour word. */
export const Logo = ({ className = "" }: { className?: string }) => (
  <span className={className}>
    <span className="d-logo">
      <WhiteCloud width={46} className="fk-logo-cloud" />
      <span>
        Flexi<b>Keys</b>
      </span>
    </span>
  </span>
);

// ---------- Card and week ----------
export function Rows({ t }: { t: Say }) {
  const row = (c: string, icon: ReactNode, tag: string, title: string, min: string) => (
    <div className="d-row">
      <span className="d-chip" style={{ background: `var(--d-${c})` }}>
        {icon}
      </span>
      <span className="d-what">
        <span className="t-small muted">{tag}</span>
        <span className="t-card">{title}</span>
      </span>
      <span className="t-small d-min">{min}</span>
    </div>
  );
  return (
    <div className="d-rows">
      {row("sun", <Hand size={28} aria-hidden />, t("P4"), t("P5"), t("P8a"))}
      {row("skyChip", <Gamepad2 size={28} aria-hidden />, t("P6"), t("P7"), t("P8b"))}
    </div>
  );
}

export function Week({ t, lang, today = "now" }: { t: Say; lang: Lang; today?: "now" | "done" }) {
  return (
    <ol className="d-week">
      {WEEK.map((d, i) => {
        const look = d === "today" && today === "done" ? "done" : d;
        return (
          <li key={i} className="d-day" data-day={look} data-new={look !== d || undefined}>
            <span>{WEEKDAYS[lang][i]}</span>
            {look === "done" && <Check size={20} strokeWidth={3.5} aria-hidden />}
            {look === "paused" && <Pause size={18} aria-hidden />}
            <Aloud>{t(look === "today" ? "P3" : look)}</Aloud>
          </li>
        );
      })}
    </ol>
  );
}

export function ChildTile({ id, label, state, onClick }: TileProps) {
  return (
    <button type="button" className="d-tile" data-state={state} disabled={state === "tried" || state === "faded"} aria-label={label} onClick={onClick}>
      <ItemArt id={id} size="var(--art)" />
    </button>
  );
}

// ---------- Cloudy: the same white cloud with pink cheeks, drawn new as one shape ----------
// The bumps have one colour, so there are no seams. The same shape in the shade colour lies under them, and the white one
// is moved up and left inside it: what stays visible is one soft shade at the bottom right.
const BUMPS: [x: number, y: number, rx: number, ry: number][] = [
  [116, 63, 50, 50], [171, 86, 41, 41], [61, 91, 42, 42], [184, 138, 44, 43], [54, 141, 44, 43], [119, 146, 76, 62],
];
const Puffs = () => BUMPS.map(([x, y, rx, ry]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} />);

export function Cloudy({ face = "calm", wave, className = "", style }: { face?: string; wave?: boolean; className?: string; style?: CSSProperties }) {
  const id = `d-c${useId().replace(/[^\w-]/g, "")}`;
  const glad = face === "glad";
  const listening = face === "listening";
  const line = { fill: "none", stroke: "var(--d-face)", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  // An arm: a short round stick in the shade colour, and a thinner white one up and left on it.
  const arm = (d: string, className?: string) => (
    <g className={className} fill="none" strokeLinecap="round">
      <path d={d} stroke="var(--d-shade)" strokeWidth="32" />
      <path d={d} stroke="var(--d-cloudy)" strokeWidth="27" transform="translate(-2 -2.5)" />
    </g>
  );
  return (
    <svg viewBox="0 0 240 212" className={`d-cloudy ${className}`} style={style} aria-hidden>
      <clipPath id={id}>
        <Puffs />
      </clipPath>
      {arm(glad ? "M40 130 L10 92" : "M36 142 L8 156")}
      {arm(wave || glad ? "M198 128 L230 84" : "M204 142 L231 156", "d-arm")}
      <g fill="var(--d-shade)">
        <Puffs />
      </g>
      <g clipPath={`url(#${id})`}>
        <g fill="var(--d-cloudy)" transform="translate(-8 -11)">
          <Puffs />
          <circle cx="56" cy="140" r="52" />
          <circle cx="140" cy="62" r="40" />
        </g>
      </g>
      <g data-face transform={listening ? "rotate(-5 118 130)" : undefined}>
        <ellipse cx="66" cy="141" rx="14" ry="9.5" fill="var(--d-cheek)" />
        <ellipse cx="166" cy="141" rx="14" ry="9.5" fill="var(--d-cheek)" />
        {glad ? (
          <>
            <path d="M76 120 Q88 102 100 120 M132 120 Q144 102 156 120" {...line} strokeWidth="7" />
            <path d="M94 134 Q116 139 138 134 Q135 164 116 164 Q97 164 94 134 Z" fill="var(--d-face)" stroke="var(--d-face)" strokeWidth="5" strokeLinejoin="round" />
            <path d="M103 156 Q116 145 129 156 Q124 163 116 163 Q108 163 103 156 Z" fill="var(--d-tongue)" />
          </>
        ) : (
          <>
            <g fill="var(--d-face)">
              <ellipse cx="89" cy={listening ? 112 : 114} rx={listening ? 12 : 11} ry={listening ? 16 : 14.5} />
              <ellipse cx="143" cy={listening ? 112 : 114} rx={listening ? 12 : 11} ry={listening ? 16 : 14.5} />
            </g>
            <g fill="var(--d-cloudy)">
              <circle cx="93" cy="107.5" r="4.2" />
              <circle cx="147" cy="107.5" r="4.2" />
              <circle cx="86" cy="120" r="2.2" />
              <circle cx="140" cy="120" r="2.2" />
            </g>
            <path d={listening ? "M109 144 Q116 149 123 144" : "M102 139 Q116 154 130 139"} {...line} strokeWidth="6.5" />
          </>
        )}
      </g>
    </svg>
  );
}

/** Cloudy in front of his sun. The sun is its own layer, so that a card can lie between the two. `--him` = his width. */
export const Hero = ({ face, wave, className = "" }: { face: string; wave?: boolean; className?: string }) => (
  <div className={`d-hero ${className}`}>
    <i className="d-sun" aria-hidden />
    <Cloudy face={face} wave={wave} className="d-him" />
  </div>
);

/** Today he floats all the time; here he hops once, waves with one arm and is still again. */
export function hop(root: Element | null) {
  for (const him of root?.querySelectorAll(".d-cloudy") ?? []) {
    if (isStill(him)) continue;
    him.animate([{ transform: "none" }, { transform: "translateY(-12px)", offset: 0.35 }, { transform: "none", offset: 0.7 }, { transform: "none" }], { duration: 640, easing: "ease-in-out" });
    him.querySelector(".d-arm")?.animate([0, 18, -8, 18, 0].map((a) => ({ transform: `rotate(${a}deg)` })), { duration: 1000, delay: 200, easing: "ease-in-out" });
  }
}

/** Cloudy's hello: one hop, one wave and a laugh, `ms` after the page opens. */
export function useHello(ms: number) {
  const box = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState("calm");
  useMoment(() => {
    hop(box.current);
    setFace("glad");
  }, ms);
  useMoment(() => setFace("calm"), ms + 1500);
  return { box, face };
}

/** Flat clouds of the sky, partly off the edges. `kind` = where they lie (d.css). */
const FLAT = "M30 92 A30 30 0 0 1 34 33 A42 42 0 0 1 112 22 A34 34 0 0 1 170 42 A26 26 0 0 1 176 92 Z";
export const Sky = ({ kind }: { kind: string }) => (
  <div className={`d-sky d-sky-${kind}`} aria-hidden>
    {[1, 2, 3, 4].map((n) => (
      <svg key={n} viewBox="0 0 204 92" data-n={n}>
        <path d={FLAT} fill="var(--d-puff)" />
      </svg>
    ))}
  </div>
);

function Motion({ t }: { t: Say }) {
  const { box, face } = useHello(500);
  return (
    <div ref={box} className="d-demo">
      <Hero face={face} wave />
      <p className="d-says t-card">{t("L9")}</p>
    </div>
  );
}

export const KIT_D: Kit = {
  name: "Today, tidied",
  line: "Cloudy in front of the morning sun.",
  feel: "The FlexiKeys you know, with the light switched on: a real blue sky, a warm sun, and Cloudy in front of it on every page, the first thing you see. White cards, big blue buttons, a little sun yellow for today.",
  Button,
  Cards: ({ t }) => (
    <div className="d-card">
      <Rows t={t} />
    </div>
  ),
  Week: (p) => (
    <div className="d-card">
      <Week {...p} />
    </div>
  ),
  ChildTile,
  tileStates: [
    ["", "at rest"],
    ["pressed", "pressed"],
    ["hold", "holding, 60 %"],
    ["hint", "hint, two soft fills"],
    ["hint-still", "hint, still version"],
    ["tried", "tried"],
    ["right", "right"],
    ["faded", "faded"],
    ["scan", "scan highlight"],
  ],
  Cloudy: ({ face }) => (
    <div className="d-face">
      <Hero face={face} />
    </div>
  ),
  faces: ["calm", "glad", "listening"],
  motion: "Cloudy hops and waves once",
  Motion,
  Landing,
  Parent,
  Child,
};
