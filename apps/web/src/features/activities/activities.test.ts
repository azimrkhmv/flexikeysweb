import { describe, expect, it, vi } from "vitest";
import { LAYOUTS, reducedKeys, tokenize } from "./keyboard";

describe("keyboard tokens & reduced set", () => {
  it("treats Uzbek oʻ/gʻ as single keys and normalizes apostrophes", () => {
    expect(tokenize("koʻz", "uz")).toEqual(["k", "oʻ", "z"]);
    expect(tokenize("Og'iz", "uz")).toEqual(["o", "gʻ", "i", "z"]);
    expect(tokenize("мяч", "ru")).toEqual(["м", "я", "ч"]);
  });

  it("keeps every needed key, adds stable distractors, preserves layout order", () => {
    const keys = reducedKeys("en", ["c", "a", "t"], 8);
    expect(keys).toHaveLength(8);
    for (const k of ["c", "a", "t"]) expect(keys).toContain(k);
    const order = LAYOUTS.en.flat();
    expect([...keys].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(keys);
    expect(reducedKeys("en", ["c", "a", "t"], 8)).toEqual(keys);
  });

  it("every uz content token exists on the uz layout", () => {
    for (const w of ["qayiq", "avtobus", "koʻz", "ogʻiz"]) for (const k of tokenize(w, "uz")) expect(LAYOUTS.uz.flat()).toContain(k);
  });
});

// Smoke: every content activity renders in its engine in every learning language (content ↔ engine contract).
import "@/messages/child";
import { createElement, type ComponentType, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { LEVELS } from "@/content/levels";
import { SKILL_GAMES } from "@/content/skillGames";
import { DEMO_PLAY, PlayContext } from "@/features/play/context";
import { ENGINES, type EngineProps } from "./registry";
import { Room, type Box } from "./room";
import { SkillPlay } from "./skill";

/** A game as the first picture of it, in a room of this size (there is no screen here to measure one). */
const draw = (lang: "uz" | "ru" | "en", room: Box, game: ReactElement) =>
  renderToString(createElement(PlayContext.Provider, { value: { ...DEMO_PLAY, learnLang: lang, uiLang: lang } }, createElement(Room, { value: room }, game)));
// The example before a game opens in the browser only, which counts how often it was seen.
const howTo = vi.hoisted(() => ({ show: false }));
vi.mock("./kit", async (kit) => ({ ...(await kit<typeof import("./kit")>()), useHowTo: () => ({ ready: true, show: howTo.show, done: () => {} }) }));
/** Sizes worked out from a room are numbers, and nothing is narrower than nothing. */
const BROKEN = /NaN|Infinity|undefined|(?:width|height|font-size):-/;

describe("engines render all content", () => {
  for (const lang of ["uz", "ru", "en"] as const)
    it(`all activities (${lang})`, { timeout: 60_000 }, () => {
      for (const level of LEVELS)
        for (const activity of level.activities) {
          const Engine = ENGINES[activity.kind] as ComponentType<EngineProps>;
          const html = draw(lang, { w: 700, h: 460 }, createElement(Engine, { activity, onDone: () => {} }));
          expect(html.length, activity.id).toBeGreaterThan(100);
          expect(html, activity.id).not.toMatch(BROKEN);
        }
    });
});

// B241: a game works out the size of everything in it from its room. Every step of every skill game, from a small phone
// to a large screen.
describe("every step of every skill game is drawn in every room", () => {
  const ROOMS: [string, "uz" | "ru" | "en", Box][] = [
    ["laptop", "uz", { w: 714, h: 477 }],
    ["low laptop window", "ru", { w: 769, h: 386 }], // B251
    ["large screen", "en", { w: 976, h: 650 }],
    ["phone", "ru", { w: 332, h: 480 }],
    ["small phone", "uz", { w: 310, h: 300 }],
    ["phone held sideways", "uz", { w: 469, h: 295 }],
  ];
  for (const [name, lang, room] of ROOMS)
    it(`${name} (${lang})`, { timeout: 60_000 }, () => {
      for (const game of SKILL_GAMES)
        for (const step of game.steps) {
          const html = draw(lang, room, createElement(SkillPlay, { game, step, seed: "test", onDone: () => {} }));
          const what = `${game.kind} ${step.tier}.${step.step}`;
          expect(html, what).toContain("fk-room");
          expect(html.length, what).toBeGreaterThan(1000);
          expect(html, what).not.toMatch(BROKEN);
        }
    });

  it("and so is the example before a game", { timeout: 60_000 }, () => {
    howTo.show = true;
    for (const [name, lang, room] of ROOMS)
      for (const kind of ["switch_sort", "secret_rule", "card_pairs"]) {
        const game = SKILL_GAMES.find((g) => g.kind === kind)!;
        for (const step of [game.steps[0], game.steps[11]]) {
          const html = draw(lang, room, createElement(SkillPlay, { game, step, seed: "test", onDone: () => {} }));
          expect(html, `${kind}, ${name}`).toContain("fk-room");
          expect(html, `${kind}, ${name}`).not.toMatch(BROKEN);
        }
      }
    howTo.show = false;
  });
});
