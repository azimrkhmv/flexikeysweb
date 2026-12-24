"use client";

import { useEffect, useRef, useState } from "react";
import { useCloudyMoves } from "@/features/parent/cloudyStore";
import { useT } from "@/lib/i18n";
import { CloudySoft, CLOUDY_FORMS, type SoftFace } from "./CloudySoft";
import { Poof } from "./Cloudy";
import { Island } from "./Island";

/**
 * A Cloudy who can be pressed (23 Dec 2026; he was only a picture there): each press turns him into the next animal and
 * back, with a glad face and a word about what he is now. A mouse over him makes him curious. "Cloudy moves: Off" stops
 * his resting movement; pressing him still works. `tap` lies over his drawing, `word` holds what he says.
 */
function usePress(face: SoftFace) {
  const t = useT();
  const [turn, setTurn] = useState(0);
  const [mood, setMood] = useState<SoftFace | null>(null);
  const [say, setSay] = useState("");
  const [width, setWidth] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const form = CLOUDY_FORMS[turn % CLOUDY_FORMS.length];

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
  return { form, turn, face: mood ?? face, tap, word };
}

/** On his island. */
export function IslandCloudy({ days, today, face = "calm" }: { days: number; today: number; face?: SoftFace }) {
  const moves = useCloudyMoves();
  const him = usePress(face);
  return (
    <span className="fk-isle-pal" data-lively={moves ? "" : undefined}>
      <Island days={days} today={today} face={him.face} form={him.form} turn={him.turn} />
      {him.tap}
      {him.word}
    </span>
  );
}

/** Without an island, beside the greeting of the home page (no child yet, or another colour set). */
export function HelloCloudy() {
  const moves = useCloudyMoves();
  const him = usePress("calm");
  return (
    <span className="fk-top-art fk-top-pal" data-buddy-hello>
      <span className="fk-cloudy-bob" data-still={moves ? undefined : ""}>
        <span key={him.turn} className={`block ${him.turn ? "fk-puff-in" : ""}`}>
          <CloudySoft wave={him.face === "calm"} face={him.face} form={him.form} shadow={false} />
        </span>
      </span>
      {him.tap}
      {him.word}
    </span>
  );
}
