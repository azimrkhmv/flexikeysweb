"use client";

import { useEffect, useRef, useState } from "react";
import { useCloudyMoves } from "@/features/parent/cloudyStore";
import { useT } from "@/lib/i18n";
import { CLOUDY_FORMS, type SoftFace } from "./CloudySoft";
import { Poof } from "./Cloudy";
import { Island } from "./Island";

/**
 * The island with a Cloudy who can be pressed (23 Dec 2026; he was only a picture there): each press turns him into
 * the next animal and back, with a glad face and a word about what he is now. A mouse over him makes him curious.
 * "Cloudy moves: Off" stops his breathing; pressing him still works.
 */
export function IslandCloudy({ days, today, face = "calm" }: { days: number; today: number; face?: SoftFace }) {
  const t = useT();
  const moves = useCloudyMoves();
  const [turn, setTurn] = useState(0);
  const [mood, setMood] = useState<SoftFace | null>(null);
  const [say, setSay] = useState("");
  const [width, setWidth] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const form = CLOUDY_FORMS[turn % CLOUDY_FORMS.length];

  return (
    <span className="fk-isle-pal" data-lively={moves ? "" : undefined}>
      <Island days={days} today={today} face={mood ?? face} form={form} turn={turn} />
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
      <span role="status" className="fk-isle-say">
        {say}
      </span>
    </span>
  );
}
