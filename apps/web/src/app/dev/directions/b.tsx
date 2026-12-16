"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Gamepad2, Hand, Heart, Pause, Shapes, Video, Volume2 } from "lucide-react";
import { ItemArt } from "@/components/ItemArt";
import { Child, Landing, Parent } from "./b-screens";
import { Aloud, isStill, useLook, useMoment, WEEK, type BtnProps, type Kit, type TileProps } from "./shared";
import { WEEKDAYS, type Say } from "./texts";
import type { Lang } from "@/lib/i18n";

// Direction B, "Soft Keys" (D1-directions.md part 3). A key: the wall is the whole button and never moves, the face on it
// goes down.

const colour = (c?: string): CSSProperties => (c ? ({ "--face": `var(--d-${c})`, "--wall": `var(--d-${c}Wall)` } as CSSProperties) : {});

export function Button({ kind = "main", state, child, icon, label, className = "", onClick, children }: BtnProps) {
  if (kind === "quiet")
    return (
      <button type="button" className={`b-quiet t-btn ${className}`} data-state={state} onClick={onClick}>
        {children}
      </button>
    );
  return (
    <button type="button" className={`b-key t-btn ${child ? "b-big" : ""} ${className}`} data-kind={kind} data-state={state} disabled={state === "disabled"} aria-label={label} onClick={onClick}>
      <span className="b-face">
        {state === "done" && <Check size={22} strokeWidth={3} aria-hidden />}
        {icon}
        {children}
      </span>
    </button>
  );
}

/** A small key with a picture: 48 px, or 76 px on the child's screens. `c` = one of the six key colours. */
export function IconKey({ label, child, c, className = "", onClick, children }: { label: string; child?: boolean; c?: string; className?: string; onClick?: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`b-key ${child ? "b-big b-sq" : "b-small"} ${className}`} data-kind="plain" style={colour(c)} aria-label={label} onClick={onClick}>
      <span className="b-face">{children}</span>
    </button>
  );
}

/** The toy keys of the landing page: they only dip. Not for a screen reader, not in the tab order. */
export function ToyKey({ c, children }: { c?: string; children?: ReactNode }) {
  return (
    <span className="b-key b-big b-toy" data-kind="plain" data-press style={colour(c)} aria-hidden>
      <span className="b-face">{children}</span>
    </span>
  );
}

const ICONS = { hand: Hand, voice: Volume2, games: Gamepad2, heart: Heart, shapes: Shapes, video: Video };
export const toy = (c: string | undefined, icon?: keyof typeof ICONS) => {
  const Icon = icon && ICONS[icon];
  return (
    <ToyKey key={`${c}-${icon}`} c={c}>
      {Icon && <Icon size={30} strokeWidth={2.25} />}
    </ToyKey>
  );
};

// ---------- The key wave ----------
const EASE = "cubic-bezier(.2,.8,.3,1)";
const dip = (el: Element, px: number, delay: number) =>
  el.animate([{ transform: "none", easing: "ease-out" }, { transform: `translateY(${px}px)`, offset: 0.355, easing: EASE }, { transform: "none" }], { duration: 310, delay });
const middle = (el: Element) => {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height];
};
export const seen = (root: Element | null, what: string) => [...(root?.querySelectorAll(what) ?? [])].filter((x) => x.getClientRects().length);

/** Each neighbour dips 3 px, 60 ms later per key of distance. Answers when the wave is under Cloudy. */
export function wave(from: Element, group: Element[], him?: Element): number {
  const [x, y, w, h] = middle(from);
  const unit = Math.min(...group.map((g) => middle(g)[2])) + 10;
  // From the edge of the pressed key, because the main key is as wide as the whole row.
  const far = (el: Element) => {
    const [a, b] = middle(el);
    return Math.min(4, Math.max(1, Math.round(Math.hypot(Math.max(0, Math.abs(a - x) - w / 2 + unit / 2), Math.max(0, Math.abs(b - y) - h / 2 + unit / 2)) / unit)));
  };
  const still = isStill(from);
  if (!still) for (const g of group) if (g !== from) dip(g.querySelector(".b-face") ?? g, 3, far(g) * 60);
  if (!him || still) return 0;
  dip(him, 4, far(him) * 60);
  return far(him) * 60 + 110;
}

/** The face of a key pressed by Cloudy himself: down 6 px, up again after 160 ms. */
export const press = (key: Element) => {
  const face = key.querySelector(".b-face");
  if (face && !isStill(key)) face.animate([{ transform: "none", easing: "ease-out" }, { transform: "translateY(6px)", offset: 0.22 }, { transform: "translateY(6px)", offset: 0.6, easing: EASE }, { transform: "none" }], { duration: 410 });
};

// ---------- Card and week ----------
export function Plates({ t }: { t: Say }) {
  const row = (c: string, icon: ReactNode, tag: string, title: string, min: string) => (
    <div className="b-plate b-row">
      <span className="b-chip" style={{ background: `var(--d-${c})` }}>
        {icon}
      </span>
      <span className="b-what">
        <span className="t-small muted">{tag}</span>
        <span className="t-card">{title}</span>
      </span>
      <span className="t-small">{min}</span>
    </div>
  );
  return (
    <div className="b-plates">
      {row("cream", <Hand size={26} aria-hidden />, t("P4"), t("P5"), t("P8a"))}
      {row("sky", <Gamepad2 size={26} aria-hidden />, t("P6"), t("P7"), t("P8b"))}
    </div>
  );
}

export function Week({ t, lang, today = "now" }: { t: Say; lang: Lang; today?: "now" | "done" }) {
  return (
    <ol className="b-week">
      {WEEK.map((d, i) => {
        const look = d === "today" && today === "done" ? "done" : d;
        return (
          <li key={i} className="b-light" data-day={look}>
            {WEEKDAYS[lang][i]}
            {look === "done" && <Check size={18} strokeWidth={3} aria-hidden />}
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
    <button type="button" className="b-key b-tile" data-kind="plain" data-state={state} disabled={state === "tried" || state === "faded"} aria-label={label} onClick={onClick}>
      <span className="b-face">
        <ItemArt id={id} size="var(--art)" />
      </span>
    </button>
  );
}

// ---------- Cloudy, the key presser ----------
const BODY = "M74 150 A35 35 0 0 1 48 88 A36 36 0 0 1 92 42 A34 34 0 0 1 154 42 A36 36 0 0 1 194 90 A34 34 0 0 1 168 150 Z";

/** The drawing ends at the soles of his shoes (y 228), so his box can simply stand on an edge. */
export function Cloudy({ face = "ready", className = "", eyes }: { face?: string; className?: string; eyes?: CSSProperties }) {
  const glad = face === "glad";
  const listening = face === "listening";
  return (
    <svg viewBox="0 0 240 228" className={`b-cloudy ${className}`} style={eyes} aria-hidden>
      <g strokeLinecap="round" fill="none">
        <path d="M100 150 C98 178 84 186 88 214 M146 150 C148 178 160 188 156 214" stroke="var(--d-puffWall)" strokeWidth="13" />
        <g fill="var(--d-shoe)">
          <rect x="66" y="210" width="34" height="18" rx="9" />
          <rect x="146" y="210" width="34" height="18" rx="9" />
        </g>
      </g>
      {/* Listening: he leans over, his shoes stay on the key. */}
      <g transform={listening ? "rotate(5 122 160)" : undefined} strokeLinecap="round" fill="none">
        <path d={glad ? "M46 114 C22 106 14 84 22 66 M198 114 C222 106 230 84 222 66" : "M46 114 C24 118 18 138 26 156 M198 114 C220 118 226 138 218 156"} stroke="var(--d-puffWall)" strokeWidth="12" />
        <g fill="var(--d-puffWall)">
          <circle cx={glad ? 22 : 26} cy={glad ? 64 : 158} r="10" />
          <circle cx={glad ? 222 : 218} cy={glad ? 64 : 158} r="10" />
          <path d={BODY} transform="translate(0 9)" />
        </g>
        <path d={BODY} fill="var(--d-puff)" />
        <g stroke="var(--d-face)" strokeWidth="5">
          <path d="M92 62 Q102 56 113 61" transform={glad ? "translate(0 -4)" : listening ? "translate(0 -6)" : undefined} />
          <path d="M131 61 Q142 56 152 62" transform={glad ? "translate(0 -4)" : undefined} />
        </g>
        <g data-eyes>
          {glad ? (
            <path d="M92 92 Q104 77 116 92 M128 92 Q140 77 152 92" stroke="var(--d-face)" strokeWidth="5.5" />
          ) : (
            <>
              <ellipse cx="104" cy="88" rx="15" ry="18" fill="var(--d-faceLight)" />
              <ellipse cx="140" cy="88" rx="15" ry="18" fill="var(--d-faceLight)" />
              <g className="b-pupils">
                <circle cx="107" cy="91" r="7.5" fill="var(--d-face)" />
                <circle cx="137" cy="91" r="7.5" fill="var(--d-face)" />
                <circle cx="104.5" cy="88" r="2.4" fill="var(--d-faceLight)" />
                <circle cx="134.5" cy="88" r="2.4" fill="var(--d-faceLight)" />
              </g>
            </>
          )}
        </g>
        {glad ? (
          <>
            <path d="M106 114 Q122 138 138 114 Z" fill="var(--d-face)" />
            <ellipse cx="122" cy="121" rx="7" ry="3.5" fill="var(--d-tongue)" />
          </>
        ) : (
          <path d={listening ? "M113 119 Q122 124 131 119" : "M108 117 Q122 130 136 117"} stroke="var(--d-face)" strokeWidth="5" />
        )}
      </g>
    </svg>
  );
}

/** The wave on a tray: once when the page opens, from the mango key, and on every press in the tray. */
export function useTray(rest: [number, number]) {
  const box = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState("ready");
  const { bind, eyes } = useLook(rest);
  const go = (from: Element) => {
    const at = wave(from, seen(box.current, ".b-tray .b-key"), seen(box.current, ".b-cloudy")[0]);
    setTimeout(() => setFace("glad"), at);
    setTimeout(() => setFace("ready"), at + 1400);
  };
  useMoment(() => {
    const main = seen(box.current, '.b-tray [data-kind="main"]')[0];
    if (!main) return;
    press(main);
    go(main);
  }, 500);
  return {
    box,
    face,
    eyes,
    bind: {
      ...bind,
      onClick: (e: React.MouseEvent) => {
        bind.onClick(e);
        const key = (e.target as Element).closest(".b-tray .b-key");
        if (key) go(key);
      },
    },
  };
}

function Motion({ t }: { t: Say }) {
  const { box, face, eyes, bind } = useTray([0, 1]);
  return (
    <div ref={box} {...bind}>
      <div className="b-stand">
        <Cloudy face={face} eyes={eyes} className="b-c120" />
      </div>
      <div className="b-tray b-demo">
        <Button>{t("L6")}</Button>
        {[toy("cream", "hand"), toy("sky", "voice"), toy("lilac", "games"), toy("pink", "heart")]}
      </div>
    </div>
  );
}

export const KIT_B: Kit = {
  name: "Soft Keys",
  line: "Everything you can press is a big soft key; pressing is the fun.",
  feel: "The page itself is quiet mint, so the keys are the only loud thing on it. Cloudy is the helper who stands on the keys and goes down with them.",
  Button,
  Cards: ({ t }) => (
    <div className="b-tray">
      <Plates t={t} />
    </div>
  ),
  Week,
  ChildTile,
  tileStates: [
    ["", "at rest, or hold at 0"],
    ["pressed", "pressed"],
    ["hold4", "holding, half way"],
    ["hold8", "holding, chosen"],
    ["hint", "hint, two dips"],
    ["hint-still", "hint, still version"],
    ["tried", "tried"],
    ["right", "right"],
    ["faded", "faded"],
    ["scan", "scan highlight"],
  ],
  Cloudy: ({ face }) => <Cloudy face={face} className="b-c170" />,
  faces: ["ready", "glad", "listening"],
  motion: "the key wave",
  Motion,
  Landing,
  Parent,
  Child,
};
