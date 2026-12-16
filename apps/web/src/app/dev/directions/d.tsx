"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Gamepad2, Hand, Pause } from "lucide-react";
import { WhiteCloud, type CloudyFace } from "@/components/Cloudy";
import { ItemArt } from "@/components/ItemArt";
import { Child, Landing, Parent } from "./d-screens";
import { Aloud, isStill, useMoment, WEEK, type BtnProps, type Kit, type TileProps } from "./shared";
import { WEEKDAYS, type Say } from "./texts";
import type { Lang } from "@/lib/i18n";

// Direction D, "Today, tidied" (D1-directions.md part 4a): the look of the real site (scheme sky_soft), with its real
// Cloudy, colours and fonts; only the weak points seen in the pictures of 15 Dec are repaired.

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
      {row("lilac", <Hand size={26} aria-hidden />, t("P4"), t("P5"), t("P8a"))}
      {row("yellow", <Gamepad2 size={26} aria-hidden />, t("P6"), t("P7"), t("P8b"))}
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
            {look === "done" && <Check size={20} strokeWidth={3} aria-hidden />}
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

// ---------- Cloudy: the real one (components/Cloudy.tsx) ----------
const FACE: Record<string, CloudyFace> = { calm: "happy", glad: "laugh", listening: "wow" };
export const Cloudy = ({ face = "calm", className = "" }: { face?: string; className?: string }) => (
  <span className={`d-cloudy ${className}`}>
    <WhiteCloud face={FACE[face]} />
  </span>
);

/** Today he floats all the time; here he floats up once and is still again. */
export function hop(root: Element | null) {
  for (const him of root?.querySelectorAll(".d-cloudy") ?? [])
    if (!isStill(him)) him.animate([{ transform: "none" }, { transform: "translateY(-14px)", offset: 0.4 }, { transform: "none" }], { duration: 700, easing: "ease-in-out" });
}

/** Cloudy's hello: one hop and a laugh, `ms` after the page opens. */
export function useHello(ms: number) {
  const box = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState("calm");
  useMoment(() => {
    hop(box.current);
    setFace("glad");
  }, ms);
  useMoment(() => setFace("calm"), ms + 1600);
  return { box, face };
}

/** The bottom of the picture: today's two soft hills. */
export const Hills = () => (
  <svg className="d-hills" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden>
    <path d="M0 60 C200 0 360 10 560 60 S860 90 1000 30 V200 H0Z" fill="var(--d-hill1)" />
    <path d="M0 120 C220 70 420 90 620 130 S880 150 1000 110 V200 H0Z" fill="var(--d-hill2)" />
  </svg>
);
export const Sky = () => (
  <div className="d-sky" aria-hidden>
    <i className="d-sun" />
    <i className="d-puff" style={{ "--x": "4%", "--y": "16%" } as CSSProperties} />
    <i className="d-puff" style={{ "--x": "52%", "--y": "12%" } as CSSProperties} />
    <Hills />
  </div>
);

function Motion({ t }: { t: Say }) {
  const { box, face } = useHello(500);
  return (
    <div ref={box} className="d-demo">
      <Cloudy face={face} className="d-c170" />
      <p className="d-says t-card">{t("L9")}</p>
    </div>
  );
}

export const KIT_D: Kit = {
  name: "Today, tidied",
  line: "The FlexiKeys of today, with its weak points repaired.",
  feel: "The same pale blue sky, the same white Cloudy, the same round letters and blue buttons. One clear picture per page, nothing floats over the content, and everything you can press has a visible edge.",
  Button,
  Cards: ({ t }) => (
    <div className="d-card">
      <Rows t={t} />
    </div>
  ),
  Week,
  ChildTile,
  tileStates: [
    ["", "at rest"],
    ["pressed", "pressed"],
    ["hold", "holding, 60 %"],
    ["hint", "hint, two soft glows"],
    ["hint-still", "hint, still version"],
    ["tried", "tried"],
    ["right", "right"],
    ["faded", "faded"],
    ["scan", "scan highlight"],
  ],
  Cloudy: ({ face }) => <Cloudy face={face} className="d-c170" />,
  faces: ["calm", "glad", "listening"],
  motion: "Cloudy floats up once",
  Motion,
  Landing,
  Parent,
  Child,
};
