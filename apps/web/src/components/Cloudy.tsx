"use client";

import { useState, type CSSProperties } from "react";
import { CloudySoft, CLOUDY_FORMS, type CloudyForm, type SoftFace } from "./CloudySoft";

/**
 * Cloudy (B101, spec 5.1): one shared drawing for the page mascot, the tour and both Cloudy games. Every form is the
 * same soft drawing (CloudySoft.tsx), so he stays himself as a bunny, a cat, a fox, a bear or a tiger. A change of form
 * is a puff of cloud: small white balls and a few sparkles hide the moment, and the new shape springs out of it.
 */
export { CLOUDY_FORMS, type CloudyForm };
export const CLOUDY_FACES = ["happy", "wow", "wink", "laugh"] as const;
export type CloudyFace = (typeof CLOUDY_FACES)[number];

/** Cloudy's cloud form: the soft round cloud (B173; a flat white cloud before, B139). The sidebar logo uses it too. */
export const SOFT_FACE: Record<CloudyFace, SoftFace> = { happy: "calm", wow: "wow", wink: "wink", laugh: "glad" };
export function WhiteCloud({ face = "happy", width, className = "" }: { face?: CloudyFace; width?: number; className?: string }) {
  return <CloudySoft face={SOFT_FACE[face]} shadow={false} width={width} height={width ? Math.round((width * 258) / 282) : undefined} className={`fk-white-cloud ${className}`} />;
}

const STAR = "M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z";
/** Where the three stars sit round Cloudy (% of his box), their size (px) and when each starts its 2.6 s twinkle. */
const TWINKLES = [
  { left: "-4%", top: "18%", size: 16, fill: "var(--spark1)", delay: "0s" },
  { left: "90%", top: "8%", size: 12, fill: "var(--spark2)", delay: "-0.9s" },
  { left: "86%", top: "70%", size: 18, fill: "var(--spark3)", delay: "-1.7s" },
];
/**
 * B139 (Update 5 spec 4.2): three small four-point stars round Cloudy (parent pages only). They twinkle with CSS
 * (`.fk-twinkle`); reduced motion and "Cloudy moves: Off" hide them.
 */
export function Twinkles() {
  return (
    <>
      {TWINKLES.map((s) => (
        <i key={s.left} className="fk-twinkle" style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay }}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={STAR} fill={s.fill} />
          </svg>
        </i>
      ))}
    </>
  );
}

/** The puff of cloud at a change of form: eight balls round him, near and far by turns. */
const PUFFS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * 45 * Math.PI) / 180;
  const far = i % 2 ? 0.52 : 0.4;
  return { x: Math.cos(a) * far, y: Math.sin(a) * far };
});
/** Mount it with a new `key` at each change (over anything that holds him; `size`: his width in px). */
export function Poof({ size }: { size: number }) {
  return (
    <span className="fk-poof" aria-hidden>
      {PUFFS.map((p, i) => (
        <i key={i} style={{ width: size * 0.42, height: size * 0.42, margin: -size * 0.21, "--tx": `${p.x * size}px`, "--ty": `${p.y * size}px` } as CSSProperties} />
      ))}
      {PUFFS.filter((_, i) => i % 2).map((p, i) => (
        <b key={i} style={{ "--tx": `${p.y * size * 1.5}px`, "--ty": `${-p.x * size * 1.5}px` } as CSSProperties} />
      ))}
    </span>
  );
}

/**
 * Cloudy in one form with one face. A change of `form` springs out of a small puff of cloud (not on the first draw;
 * with reduced motion he just changes). Decoration: `aria-hidden` unless a `label` is given.
 */
export function Cloudy({
  size,
  form = "cloud",
  face = "happy",
  walk,
  label,
  className = "",
  style,
}: {
  size: number;
  form?: CloudyForm;
  face?: CloudyFace;
  /** The feet paddle (Cloudy is moving fast). */
  walk?: boolean;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const [change, setChange] = useState({ form, n: 0 });
  if (change.form !== form) setChange({ form, n: change.n + 1 });
  return (
    <span
      className={`fk-puff ${walk ? "walk" : ""} ${className}`}
      data-form={form}
      data-face={face}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: size, height: size, ...style }}
    >
      <span key={change.n} className={`fk-puff-him ${change.n ? "fk-puff-in" : ""}`}>
        <CloudySoft face={SOFT_FACE[face]} form={form} shadow={false} width={size} height={Math.round((size * 258) / 282)} />
      </span>
      {change.n > 0 && <Poof key={`p${change.n}`} size={size} />}
    </span>
  );
}

/**
 * An outlined cloud: the drifting page clouds (--cloud) and, with `game`, the clouds of Find Cloudy (spec 6: targets
 * use --gameCloud with a --gameEdge outline, which stands out 3:1 from the sky in every set).
 */
export function CloudShape({ className = "", game }: { className?: string; game?: boolean }) {
  return (
    <svg viewBox="-4 0 128 72" aria-hidden className={className} style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}>
      <path d="M26 64C8 64 2 50 10 40C7 25 22 16 34 23C40 6 65 5 73 21C87 13 106 24 101 40C116 43 115 64 98 64Z" fill={game ? "var(--gameCloud)" : "var(--cloud)"} stroke={game ? "var(--gameEdge)" : "var(--edge)"} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M22 55C44 61 80 61 102 54" fill="none" stroke={game ? "var(--cloudyShade)" : "var(--line)"} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
