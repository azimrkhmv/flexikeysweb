"use client";

import type { MascotMood } from "@/lib/types";
import { ActLayer, HANDS_OF, type CloudyAct } from "./CloudyActs";
import { CloudySoft, type CloudyForm, type SoftFace } from "./CloudySoft";

// The cloud hero: no name, doesn't talk down, doesn't teach — just supports (design board). The same soft Cloudy as
// everywhere (B173), with the mood's face, the child's hat and colour from the shop, and small signs round him.
// B240: he moves with his whole body and his hands. `act` is what he does (CloudyActs.tsx); each mood has its own.

const FACES: Record<MascotMood, SoftFace> = { calm: "calm", happy: "glad", celebrate: "glad", wave: "calm", curious: "curious", sleepy: "sleepy", thinking: "thinking" };
const ACTS: Record<MascotMood, CloudyAct> = { calm: "idle", happy: "hop", celebrate: "cheer", wave: "wave", curious: "peek", sleepy: "sleep", thinking: "think" };

export function Mascot({
  mood = "calm",
  act = ACTS[mood],
  face = FACES[mood],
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
  face?: SoftFace;
  form?: CloudyForm;
  /** Pixels, or "fill": as wide as the box he is in (which is then a CSS size container). */
  size?: number | "fill";
  hat?: string;
  tint?: string;
  /** He floats a little above the page. Off where he stands on something. */
  float?: boolean;
  className?: string;
  label?: string;
}) {
  const box = size === "fill" ? { width: "100%", aspectRatio: "1 / 0.82" } : { width: size, height: size * 0.82 };
  return (
    <div
      className={`fk-mascot relative inline-block ${className}`}
      data-act={act}
      style={box}
      {...(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label ?? "FlexiKeys cloud" })}
    >
      <i className="fk-him-floor" aria-hidden />
      <ActLayer act={act} back />
      <div className={`h-full w-full ${float && act === "idle" ? "fk-float" : ""}`}>
        <div className="fk-him">
          <CloudySoft face={face} form={form} hands={HANDS_OF[act]} shadow={false} bare={!!hat} tint={tint} width="100%" height="100%" />
          {hat && (
            <span className="absolute left-1/2 top-0 leading-none" style={{ fontSize: size === "fill" ? "21cqw" : size * 0.21, transform: "translate(-50%, -18%)" }} aria-hidden>
              {hat}
            </span>
          )}
        </div>
      </div>
      <ActLayer act={act} />
    </div>
  );
}
