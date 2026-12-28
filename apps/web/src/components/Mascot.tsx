"use client";

import type { MascotMood } from "@/lib/types";
import { CloudySoft, type CloudyForm, type SoftFace } from "./CloudySoft";

// The cloud hero: no name, doesn't talk down, doesn't teach — just supports (design board). The same soft Cloudy as
// everywhere (B173), with the mood's face, the child's hat and colour from the shop, and small signs round him.
// B240: he moves with his whole body. `act` is what he does (globals.css "Cloudy's moves"); each mood has its own.

export const CLOUDY_ACTS = ["idle", "hop", "cheer", "dance", "spin", "wave", "think", "peek", "point", "sleep"] as const;
export type CloudyAct = (typeof CLOUDY_ACTS)[number];

export const FACES: Record<MascotMood, SoftFace> = { calm: "calm", happy: "glad", celebrate: "glad", wave: "calm", curious: "curious", sleepy: "sleepy", thinking: "thinking" };
const ACTS: Record<MascotMood, CloudyAct> = { calm: "idle", happy: "hop", celebrate: "cheer", wave: "wave", curious: "peek", sleepy: "sleep", thinking: "think" };

const STAR = "M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z";
/** The stars of a cheer fly out to these places (% of his width) and come again with each jump. */
const BURST = [[-58, -44], [58, -48], [-70, 6], [70, 2], [-30, -72], [32, -74]] as const;

export function Mascot({
  mood = "calm",
  act = ACTS[mood],
  form,
  size = 160,
  hat,
  tint,
  float = true,
  className = "",
  label,
}: {
  mood?: MascotMood;
  act?: CloudyAct;
  form?: CloudyForm;
  size?: number;
  hat?: string;
  tint?: string;
  /** He floats a little above the page. Off where he stands on something. */
  float?: boolean;
  className?: string;
  label?: string;
}) {
  const height = size * 0.82;
  return (
    <div
      className={`fk-mascot relative inline-block ${className}`}
      data-act={act}
      style={{ width: size, height }}
      {...(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label ?? "FlexiKeys cloud" })}
    >
      <i className="fk-him-floor" aria-hidden />
      <div className={`h-full w-full ${float && act === "idle" ? "fk-float" : ""}`}>
        {/* A new act starts from its beginning. */}
        <div key={act} className="fk-him">
          <CloudySoft face={FACES[mood]} form={form} wave={act === "wave" || act === "point"} shadow={false} tint={tint} width={size} height={height} />
          {hat && (
            <span className="absolute left-1/2 top-0 leading-none" style={{ fontSize: size * 0.21, transform: "translate(-50%, -18%)" }} aria-hidden>
              {hat}
            </span>
          )}
        </div>
      </div>
      {act === "cheer" && (
        <span className="fk-him-burst" aria-hidden>
          {BURST.map(([x, y], i) => (
            <svg key={i} viewBox="0 0 24 24" style={{ "--tx": `${(x / 100) * size}px`, "--ty": `${(y / 100) * size}px`, width: size * (i % 2 ? 0.1 : 0.14) } as React.CSSProperties}>
              <path d={STAR} fill={`var(--spark${(i % 3) + 1})`} />
            </svg>
          ))}
        </span>
      )}
      {act === "sleep" && (
        <span className="fk-him-zzz" style={{ fontSize: size * 0.13 }} aria-hidden>
          <b>z</b>
          <b>z</b>
          <b>z</b>
        </span>
      )}
      {act === "think" && (
        <span className="fk-him-dots" style={{ width: size * 0.26 }} aria-hidden>
          <b />
          <b />
          <b />
        </span>
      )}
    </div>
  );
}
