import { describe, expect, it } from "vitest";
import { LEVELS } from "@/content/levels";
import { SKILL_GAME_BY_ID } from "@/content/skillGames";
import { GOAL_GAMES } from "@/lib/roadmap";

// B128: "Play" on a day page opens that very game in child mode: a skill game (`<kind>-skill`) or, for a theme-world
// kind without one, an activity of that kind in a level. Every game a plan can hold must be one of the two.
describe("every planned game can be opened", () => {
  const kinds = [...new Set(Object.values(GOAL_GAMES).flat())];
  it.each(kinds)("%s", (kind) => {
    const skill = SKILL_GAME_BY_ID[`${kind}-skill`];
    const activity = LEVELS.some((l) => l.activities.some((a) => a.kind === kind));
    expect(Boolean(skill || activity)).toBe(true);
  });
});
