"use client";

import { Cloudy, Twinkles } from "@/components/Cloudy";
import { sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { useLang, useT } from "@/lib/i18n";
import type { Child } from "@/lib/types";
import { useCloudyMoves } from "./cloudyStore";

/**
 * B139 (Update 5 spec 4.2): on the plan page, a white Cloudy with a speech bubble and one line from today's plan
 * ("3 games and 1 exercise today!"). The numbers come from the real plan (a parent page, so numbers are fine). Today
 * has no items: nothing is drawn. It sits in the page, next to the headline, so it never covers text, buttons or
 * cards. He floats and the stars twinkle; reduced motion and "Cloudy moves: Off" stop both.
 */
export function CloudyHello({ kids }: { kids: Child[] }) {
  const t = useT();
  const db = useDb();
  const [lang] = useLang();
  const moves = useCloudyMoves();
  const today = localDate();
  const day = kids
    .map((c) => {
      const plan = sel.roadmap(db, c.id);
      const i = plan ? sel.planDates(db, c.id).indexOf(today) : -1;
      return plan && i >= 0 ? plan.days[i] : undefined;
    })
    .find((d) => d && d.games.length + d.exercises.length > 0);
  if (!day) return null;

  const rules = new Intl.PluralRules(lang);
  const count = (what: "g" | "e", n: number) => {
    const cat = rules.select(n);
    return t(`cloudy.say.${what}.${["one", "few", "many"].includes(cat) ? cat : "other"}`, { n });
  };
  const line = day.exercises.length
    ? t("cloudy.say", { g: count("g", day.games.length), e: count("e", day.exercises.length) })
    : t("cloudy.say.games", { g: count("g", day.games.length) });

  return (
    <div className="mb-6 flex items-center gap-3" data-cloudy-hello>
      <span className="relative block shrink-0" data-still={moves ? undefined : ""} aria-hidden>
        <span className="fk-cloudy-bob">
          <Cloudy size={76} form="cloud" />
          <Twinkles />
        </span>
      </span>
      <p className="fk-say min-w-0">{line}</p>
    </div>
  );
}
