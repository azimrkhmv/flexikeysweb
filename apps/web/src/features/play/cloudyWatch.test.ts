import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BIG, onward, PARTY, REST, STEPS } from "@/components/antics";
import { CLOUDY_ACTS } from "@/components/CloudyActs";
import { joy, whileWaiting } from "./cloudyWatch";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

describe("Cloudy beside a game (B240)", () => {
  it("every act moves his body and has its face", () => {
    for (const act of CLOUDY_ACTS) {
      expect(css, act).toMatch(new RegExp(`\\[data-act="${act}"\\][^{}]*\\.fk-him \\{ animation: `));
      expect(STEPS[act].act).toBe(act);
    }
  });

  it("right answers: a short joy, each time another one, and every third in a row a big one", () => {
    const turn = { small: 0, big: 0 };
    const all = Array.from({ length: 12 }, (_, i) => joy(i + 1, turn));
    all.forEach((steps, i) => {
      const ms = steps.reduce((sum, s) => sum + s.ms, 0);
      if ((i + 1) % 3) expect(ms).toBeLessThan(2000);
      else expect(BIG).toContain(steps);
      if (i) expect(steps[0].act).not.toBe(all[i - 1][0].act);
    });
    expect(new Set(all.filter((_, i) => (i + 1) % 3 === 0).map((s) => s[0].act)).size).toBe(BIG.length);
    // A miss begins the row again: no big joy until three in a row are right.
    expect(joy(1, turn)[0].ms).toBeLessThan(2000);
  });

  it("while the child takes their time he mostly rests, and he sleeps only after two minutes", () => {
    const seconds = Array.from({ length: 120 }, (_, s) => whileWaiting(s));
    expect(seconds.slice(0, 10).every((x) => x === undefined)).toBe(true);
    expect(seconds.filter(Boolean).length).toBeLessThan(24);
    expect(seconds.some((x) => x?.act === "sleep")).toBe(false);
    expect(whileWaiting(200)?.act).toBe("sleep");
  });

  it("alone he waves first, plays every trick once with a rest before it, then sleeps", () => {
    for (const dice of [0, 0.5, 0.99]) {
      let at = { steps: [REST, STEPS.wave] as readonly (typeof REST)[], i: 0 };
      const acts = [at.steps[at.i].act];
      while (acts.at(-1) !== "sleep") {
        at = onward(at, () => dice);
        acts.push(at.steps[at.i].act);
        expect(acts.length).toBeLessThan(40);
      }
      expect(acts.slice(0, 3)).toEqual(["idle", "wave", "idle"]);
      for (const big of ["rainbow", "juggle", "rain", "dance", "bubbles", "hide", "peek", "spin"]) expect(acts.filter((a) => a === big)).toHaveLength(1);
      acts.forEach((a, i) => i && expect(a).not.toBe(acts[i - 1]));
    }
  });

  it("the end of the day has room for his whole joy before the page goes home (15 s)", () => {
    expect(PARTY.slice(0, -1).reduce((sum, s) => sum + s.ms, 0)).toBeLessThanOrEqual(15_000);
  });
});
