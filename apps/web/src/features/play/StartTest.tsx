"use client";

import { useMemo, useRef, useState } from "react";
import { SKILL_GAME_BY_ID } from "@/content/skillGames";
import { SkillPlay } from "@/features/activities/skill";
import { sel, useDb } from "@/lib/api";
import { localDate } from "@/lib/api/schema";
import { nextStep, TEST_ROUNDS, type TEST_GAMES } from "@/lib/dayRun";
import { daySeed } from "@/lib/games/rng";
import { aimOf, levelFor, needsMet } from "@/lib/skill";
import type { Child } from "@/lib/types";
import { PlayContext, usePlay, type PlayCtx } from "./context";

/**
 * B233: the starting test, played as ordinary games. Each area starts at the child's first guess (from the parent's
 * answers, or the level an adult picked) and moves up after a right first go, down after a miss. The child sees no number, no result and no failure:
 * a miss gets the usual soft hint and can be put right. Only the answers up to the first miss of a question count,
 * so a question solved with the hint never makes the child look stronger than they are.
 */
export function StartTest({ child, areas, onArea, onDone }: { child: Child; areas: typeof TEST_GAMES; onArea: () => void; onDone: () => void }) {
  const ctx = usePlay();
  const db = useDb();
  const [plan] = useState(() => {
    const skills = sel.skills(db, child.id);
    const tops = sel.tiers(db, child.id);
    return areas.map(({ area, kind }) => {
      const game = SKILL_GAME_BY_ID[`${kind}-skill`];
      const steps = game.steps.filter((s) => needsMet(s.needs, tops));
      const at = levelFor(aimOf(skills[area]), 0.5, steps.map((s) => ({ activityId: game.id, kind, level: 0, area, tier: s.tier, step: s.step })));
      return { area, game, steps, first: steps.findIndex((s) => s.tier === at.tier && s.step === at.step) };
    });
  });
  const [at, setAt] = useState({ area: 0, round: 0, step: plan[0].first });
  const missed = useRef(false);
  const inner: PlayCtx = useMemo(
    () => ({
      ...ctx,
      emit: (e) => {
        ctx.emit(missed.current ? { ...e, practice: true } : e);
        if ((e.type === "select" || e.type === "key") && e.correct === false) missed.current = true;
      },
    }),
    [ctx],
  );

  const next = () => {
    const right = !missed.current;
    missed.current = false;
    if (at.round + 1 < TEST_ROUNDS) return setAt({ ...at, round: at.round + 1, step: nextStep(at.step, right, at.round, plan[at.area].steps.length - 1) });
    if (at.area + 1 >= plan.length) return onDone();
    onArea();
    setAt({ area: at.area + 1, round: 0, step: plan[at.area + 1].first });
  };

  const { area, game, steps } = plan[at.area];
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col" data-start-test={area}>
      {/* How far along, as clouds and never as a number (rule 1). */}
      <p className="flex justify-center gap-2 pb-1 text-2xl leading-none" aria-hidden>
        {plan.map((p, k) => (
          <span key={p.area} className={k <= at.area ? "" : "opacity-25"}>
            ☁️
          </span>
        ))}
      </p>
      <PlayContext.Provider value={inner}>
        <SkillPlay key={`${area}-${at.round}`} game={game} step={steps[at.step]} seed={daySeed(child.id, localDate(), `test-${area}-${at.round}`)} count={1} onDone={next} />
      </PlayContext.Provider>
    </div>
  );
}
