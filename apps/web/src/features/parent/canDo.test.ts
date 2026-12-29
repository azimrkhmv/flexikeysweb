import { describe, expect, it } from "vitest";
import { SKILL_GAMES } from "@/content/skillGames";
import { canDoText } from "./SkillProgress";

describe("what a child can do, after \"Now:\" (B245)", () => {
  const all = SKILL_GAMES.flatMap((g) => g.steps.flatMap((s) => (["en", "uz", "ru"] as const).map((lang) => canDoText({ activityId: g.id, tier: s.tier, step: s.step }, lang))));

  it("starts small, but the name of a pattern keeps its capitals", () => {
    const texts = all.filter((x): x is string => !!x);
    expect(texts.length).toBeGreaterThan(1000);
    expect(texts.filter((x) => /^\p{Ll}\p{Lu}/u.test(x))).toEqual([]); // it said "aAB qatorini"
    expect(texts.filter((x) => /^\p{Lu}(?!\p{Lu})/u.test(x))).toEqual([]);
    expect(texts.some((x) => x.startsWith("AAB qatorini"))).toBe(true);
  });
});
