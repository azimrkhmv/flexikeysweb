"use client";

import type { MascotMood } from "@/lib/types";
import { CloudySoft, type SoftFace } from "./CloudySoft";

// The cloud hero: no name, doesn't talk down, doesn't teach — just supports (design board). The same soft Cloudy as
// everywhere (B173), with the mood's face, the child's hat and colour from the shop, and small signs round him.

const FACES: Record<MascotMood, SoftFace> = { calm: "calm", happy: "glad", celebrate: "glad", wave: "calm", curious: "curious", sleepy: "sleepy", thinking: "thinking" };

export function Mascot({
  mood = "calm",
  size = 160,
  hat,
  tint,
  float = true,
  className = "",
  label,
}: {
  mood?: MascotMood;
  size?: number;
  hat?: string;
  tint?: string;
  float?: boolean;
  className?: string;
  label?: string;
}) {
  return (
    <div className={`relative inline-block ${float ? "fk-float" : ""} ${className}`} style={{ width: size, height: size * 0.82 }} {...(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label ?? "FlexiKeys cloud" })}>
      <CloudySoft face={FACES[mood]} wave={mood === "wave"} tint={tint} width={size} height={size * 0.82} />
      <svg viewBox="0 0 200 164" width={size} height={size * 0.82} className="absolute inset-0 overflow-visible" aria-hidden>
        {mood === "celebrate" && (
          <g fontSize="18" className="fk-pop">
            <text x="8" y="40">✨</text>
            <text x="170" y="34">⭐</text>
            <text x="178" y="120">✨</text>
            <text x="0" y="130">⭐</text>
          </g>
        )}
        {mood === "sleepy" && (
          <g fill="var(--muted)" fontWeight="800">
            <text x="156" y="34" fontSize="18">z</text>
            <text x="170" y="18" fontSize="14">z</text>
          </g>
        )}
        {mood === "thinking" && <text x="156" y="34" fontSize="22">💭</text>}
        {hat && (
          <text x="100" y="30" fontSize="40" textAnchor="middle">
            {hat}
          </text>
        )}
      </svg>
    </div>
  );
}
