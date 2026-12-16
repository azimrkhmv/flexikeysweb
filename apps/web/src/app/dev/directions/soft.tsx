"use client";

import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { isStill, useMoment } from "./shared";

// What options E to H share: the soft Cloudy, the fluffy clouds, the phone's status bar, one hello. No picture files.

type Ball = readonly [x: number, y: number, r: number];
const PUFFS: Ball[] = [[140, 136, 84], [140, 72, 58], [197, 94, 48], [84, 96, 48], [56, 148, 46], [225, 148, 46], [92, 182, 45], [189, 183, 46], [140, 192, 44]];
const balls = (all: readonly Ball[], fill?: string) => all.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />);
const Stops = ({ list }: { list: [at: number, colour: string, opacity?: number][] }) => list.map(([at, colour, opacity = 1]) => <stop key={at} offset={at} stopColor={`var(--d-${colour})`} stopOpacity={opacity} />);
const useIds = () => {
  const id = `s${useId().replace(/[^\w-]/g, "")}`;
  return { id: (k: string) => `${id}-${k}`, url: (k: string) => `url(#${id}-${k})` };
};

/**
 * Cloudy as a soft round cloud: every puff is a ball with its light at the top left, one big light belly lies over them
 * (so no seam crosses the face), then one shade and one warm light for the whole body.
 * His colours per option: lit, body, shade, deep, bounce, cheek, face (tokens.ts). Faces: calm, glad, listening.
 */
export function CloudySoft({ face = "calm", wave, shadow = true, className = "", style }: { face?: string; wave?: boolean; shadow?: boolean; className?: string; style?: CSSProperties }) {
  const { id, url } = useIds();
  const glad = face === "glad";
  const listening = face === "listening";
  const arm = (x: number, y: number, turn: number, name?: string) => (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <ellipse className={name} rx="13" ry="21" fill={url("puff")} />
    </g>
  );
  const eye = (x: number) =>
    glad ? (
      <path key={x} d={`M${x - 13} 141 Q${x} 121 ${x + 13} 141`} fill="none" stroke="var(--d-face)" strokeWidth="7" strokeLinecap="round" />
    ) : (
      <g key={x} transform={`translate(${x} ${listening ? 134 : 136})`}>
        <ellipse rx={listening ? 13.5 : 12.5} ry={listening ? 17.5 : 16} fill="var(--d-face)" />
        <ellipse cy="7" rx="8" ry="7" fill="var(--d-deep)" opacity="0.55" />
        <circle cx="4.5" cy="-6" r="5" fill="var(--d-lit)" />
        <circle cx="-5" cy="6" r="2.4" fill="var(--d-lit)" />
      </g>
    );
  return (
    <svg viewBox="0 0 282 258" className={`s-cloudy ${className}`} style={style} data-face={face} aria-hidden>
      <defs>
        <radialGradient id={id("puff")} cx=".5" cy=".5" r=".62" fx=".34" fy=".24">
          <Stops list={[[0, "lit"], [0.42, "body"], [0.78, "shade"], [1, "deep"]]} />
        </radialGradient>
        <radialGradient id={id("belly")} cx=".46" cy=".44" r=".54">
          <Stops list={[[0, "lit"], [0.62, "body"], [0.8, "body", 0.85], [1, "body", 0]]} />
        </radialGradient>
        <radialGradient id={id("shade")} gradientUnits="userSpaceOnUse" cx="112" cy="84" r="176">
          <Stops list={[[0.5, "shade", 0], [0.8, "shade", 0.6], [1, "deep", 0.75]]} />
        </radialGradient>
        <radialGradient id={id("warm")} gradientUnits="userSpaceOnUse" cx="212" cy="218" r="84">
          <Stops list={[[0, "bounce", 0.85], [1, "bounce", 0]]} />
        </radialGradient>
        <radialGradient id={id("light")} gradientUnits="userSpaceOnUse" cx="112" cy="46" r="60">
          <Stops list={[[0, "lit", 0.95], [1, "lit", 0]]} />
        </radialGradient>
        <radialGradient id={id("cheek")}>
          <Stops list={[[0, "cheek", 0.95], [0.45, "cheek", 0.7], [1, "cheek", 0]]} />
        </radialGradient>
        <radialGradient id={id("floor")}>
          <Stops list={[[0, "deep", 0.6], [0.6, "deep", 0.28], [1, "deep", 0]]} />
        </radialGradient>
        <clipPath id={id("all")}>{balls(PUFFS)}</clipPath>
      </defs>
      {shadow && <ellipse cx="141" cy="237" rx="104" ry="14" fill={url("floor")} />}
      <ellipse cx="112" cy="227" rx="20" ry="13" fill={url("puff")} />
      <ellipse cx="172" cy="227" rx="20" ry="13" fill={url("puff")} />
      {glad && arm(24, 112, -34)}
      {(wave || glad) && arm(258, 112, 34, "s-arm")}
      {balls(PUFFS, url("puff"))}
      <g clipPath={url("all")}>
        <ellipse cx="140" cy="146" rx="112" ry="82" fill={url("belly")} />
        {["shade", "warm", "light"].map((k) => (
          <rect key={k} width="282" height="258" fill={url(k)} />
        ))}
      </g>
      {!glad && arm(30, 176, 28)}
      {!(wave || glad) && arm(252, 176, -28)}
      {/* data-eyes: what the check script measures. */}
      <g data-eyes transform={`translate(141 148) scale(1.2) ${listening ? "rotate(-6)" : ""} translate(-141 -151)`}>
        <ellipse cx="82" cy="163" rx="20" ry="14" fill={url("cheek")} />
        <ellipse cx="200" cy="163" rx="20" ry="14" fill={url("cheek")} />
        {[109, 173].map(eye)}
        {glad ? (
          <>
            <path d="M120 155 Q141 161 162 155 Q161 185 141 185 Q121 185 120 155Z" fill="var(--d-face)" stroke="var(--d-face)" strokeWidth="4" strokeLinejoin="round" />
            <path d="M127 177 Q141 163 155 177 Q150 185 141 185 Q132 185 127 177Z" fill="var(--d-cheek)" />
          </>
        ) : listening ? (
          <ellipse cx="141" cy="166" rx="6" ry="7" fill="var(--d-face)" />
        ) : (
          <path d="M128 161 Q141 174 154 161" fill="none" stroke="var(--d-face)" strokeWidth="6" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}

/** Small fluffy clouds without a face, in Cloudy's colours. */
const BANKS: Record<string, { box: string; all: Ball[] }> = {
  wide: { box: "0 0 260 96", all: [[36, 66, 30], [82, 50, 40], [222, 70, 26], [184, 54, 36], [134, 58, 44]] },
  low: { box: "0 0 150 80", all: [[112, 56, 24], [30, 52, 28], [74, 44, 36]] },
};
export function Fluff({ kind = "wide", className = "", style }: { kind?: string; className?: string; style?: CSSProperties }) {
  const { id, url } = useIds();
  return (
    <svg viewBox={BANKS[kind].box} className={`s-fluff ${className}`} style={style} aria-hidden>
      <radialGradient id={id("puff")} cx=".5" cy=".5" r=".62" fx=".36" fy=".2">
        <Stops list={[[0, "lit"], [0.5, "body"], [0.85, "shade"], [1, "deep"]]} />
      </radialGradient>
      {balls(BANKS[kind].all, url("puff"))}
    </svg>
  );
}

/** The top line of a phone, as in a picture of an app. Only inside the drawn phones (`frame=1`). */
export const StatusBar = () => (
  <div className="s-status" aria-hidden>
    <b>9:41</b>
    <svg viewBox="0 0 66 14" width="66" height="14" fill="currentColor">
      <rect x="0" y="9" width="3" height="5" rx="1" />
      <rect x="4.6" y="6.5" width="3" height="7.5" rx="1" />
      <rect x="9.2" y="3.5" width="3" height="10.5" rx="1" />
      <rect x="13.8" y="0.5" width="3" height="13.5" rx="1" />
      <path d="M22 4.6a12 12 0 0 1 16 0M25 8a7.6 7.6 0 0 1 10 0M28 11.2a3.4 3.4 0 0 1 4 0" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <rect x="43.5" y="1.5" width="19" height="11" rx="3.5" fill="none" stroke="currentColor" opacity="0.6" />
      <rect x="45.3" y="3.3" width="15.4" height="7.4" rx="2" />
      <rect x="63.6" y="5" width="1.8" height="4" rx="0.9" opacity="0.6" />
    </svg>
  </div>
);

/** The word with the small Cloudy. */
export const Logo = ({ className = "" }: { className?: string }) => (
  <span className={`s-logo ${className}`}>
    <CloudySoft shadow={false} />
    FlexiKeys
  </span>
);

/** One hop and one wave, then he is still again. */
export function cheer(root: Element | null) {
  for (const him of root?.querySelectorAll("[data-hop]") ?? []) {
    if (isStill(him)) continue;
    him.animate([{ transform: "none" }, { transform: "translateY(-5%) scale(1.02, 0.99)", offset: 0.35 }, { transform: "none", offset: 0.75 }, { transform: "none" }], { duration: 700, easing: "ease-in-out" });
    him.querySelector(".s-arm")?.animate([0, 20, -8, 20, 0].map((a) => ({ transform: `rotate(${a}deg)` })), { duration: 1000, delay: 150, easing: "ease-in-out" });
  }
}

/** His hello: one hop and a laugh, `ms` after the page opens. */
export function useHello(ms = 500) {
  const box = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState("calm");
  useMoment(() => {
    cheer(box.current);
    setFace("glad");
  }, ms);
  useMoment(() => setFace("calm"), ms + 1500);
  return { box, face };
}

/** The parent's "Start the day": Cloudy laughs and today is done in the mock. */
export function useStart(play: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const start = () => {
    setStarted(true);
    cheer(box.current);
  };
  useMoment(start, 700, play);
  return { box, started, start };
}

/** The element that hops. */
export const Him = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div data-hop className={className}>
    {children}
  </div>
);
