"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCloudyMoves } from "@/features/parent/cloudyStore";
import { useT } from "@/lib/i18n";
import { useAntics } from "./antics";
import { Poof } from "./Cloudy";
import { ActLayer, HANDS_OF } from "./CloudyActs";
import { CloudySoft, CLOUDY_FORMS, type SoftFace } from "./CloudySoft";
import { Island } from "./Island";

/**
 * A Cloudy who can be pressed (23 Dec 2026; he was only a picture there): each press turns him into the next animal and
 * back, with a glad face and a word about what he is now. A mouse over him makes him curious. Left alone he plays small
 * tricks (B240, antics.ts). "Cloudy moves: Off" stops his movement; pressing him still works. `tap` lies over his
 * drawing, `word` holds what he says.
 */
function usePress(face: SoftFace, moves: boolean) {
  const t = useT();
  const [turn, setTurn] = useState(0);
  const [mood, setMood] = useState<SoftFace | null>(null);
  const [say, setSay] = useState("");
  const [width, setWidth] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const form = CLOUDY_FORMS[turn % CLOUDY_FORMS.length];
  const trick = useAntics(moves && !mood && face !== "sleepy");

  const tap = (
    <button
      type="button"
      className="fk-isle-tap"
      aria-label="Cloudy"
      data-form={form}
      onPointerEnter={(e) => e.pointerType === "mouse" && !mood && setMood("curious")}
      onPointerLeave={() => mood === "curious" && setMood(null)}
      onClick={(e) => {
        setWidth(e.currentTarget.offsetWidth);
        setTurn(turn + 1);
        setMood("glad");
        setSay(t("cloudy.now", { form: t(`cloudy.form.${CLOUDY_FORMS[(turn + 1) % CLOUDY_FORMS.length]}`) }));
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          setMood(null);
          setSay("");
        }, 3500);
      }}
    >
      {turn > 0 && <Poof key={turn} size={width} />}
    </button>
  );
  const word = (
    <span role="status" className="fk-isle-say">
      {say}
    </span>
  );
  if (mood) return { form, turn, face: mood, act: "idle" as const, tap, word };
  if (face === "sleepy") return { form, turn, face, act: "sleep" as const, tap, word };
  return { form, turn, face: trick.act === "idle" ? face : trick.face, act: trick.act, tap, word };
}

/** On his island. `ahead`, `next`, `arrive`: the home page's path (B238): the next days above, the word under the first of them, and a new day since the last visit. `children` lie over the drawing. */
export function IslandCloudy({ days, today, face = "calm", ahead, next, arrive, children }: { days: number; today: number; face?: SoftFace; ahead?: number[]; next?: string; arrive?: boolean; children?: ReactNode }) {
  const moves = useCloudyMoves();
  const him = usePress(face, moves);
  return (
    <span className="fk-isle-pal" data-still={moves ? undefined : ""} data-ahead={ahead ? "" : undefined} data-arrive={arrive ? "" : undefined}>
      <Island days={days} today={today} face={him.face} form={him.form} turn={him.turn} act={him.act} ahead={ahead} />
      {ahead && next && <span className="fk-isle-next">{next}</span>}
      {children}
      {him.tap}
      {him.word}
    </span>
  );
}

/**
 * Beside the greeting of the home page (no child yet, or another colour set). `isle`: on a wide screen he stands on an
 * island, on a phone without it (globals.css); it is the richer one, as it will be after some days.
 */
export function HelloCloudy({ isle }: { isle?: boolean }) {
  const moves = useCloudyMoves();
  const him = usePress("calm", moves);
  return (
    <span className="fk-top-art fk-top-pal" data-buddy-hello>
      <span className="fk-hello" data-still={moves ? undefined : ""}>
        {isle && <Island days={4} today={4} him={false} />}
        <span className="fk-cloudy-bob" data-still={moves ? undefined : ""}>
          <span key={him.turn} className={`relative block ${him.turn ? "fk-puff-in" : ""}`} data-act={him.act}>
            <ActLayer act={him.act} back />
            <span className="fk-him block">
              <CloudySoft hands={HANDS_OF[him.act]} face={him.face} form={him.form} shadow={false} />
            </span>
            <ActLayer act={him.act} />
          </span>
        </span>
        {him.tap}
        {him.word}
      </span>
    </span>
  );
}
