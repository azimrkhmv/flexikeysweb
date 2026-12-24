import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUDDY_SKY, ISLANDS_SKY, CLOUDY_TONE_FORMS, contrast, PALETTES, SETS, THEME_CSS, TOKEN_NAMES, tokensOf } from "./theme";
import { readdirSync, readFileSync as readSrc, statSync } from "node:fs";
import { join } from "node:path";
import { NOTE_COLOURS, NOTE_INK, TASK_COLOURS } from "@/content/taskColors";
import { ringsOf, TASK_SURFACES, taskRingOn } from "./theme";

// B107, Update 3 spec 2.3: the contrast of the spec's pairs in all 19 sets (15 until B173, 11 until B137) (WCAG 2.2 AA: 4.5:1 for text, 3:1 for a
// game target's edge), and our own pairs for the pale tints derived in lib/theme.ts.

const SPEC_PAIRS: [what: string, fg: string, bg: string, min: number][] = [
  ["body text on a card", "ink", "paperSolid", 4.5],
  ["soft text on a card", "muted", "paperSolid", 4.5],
  ["accent text on a card", "accentText", "paperSolid", 4.5],
  ["button text on the top of the main button", "btnText", "btnA", 4.5],
  ["button text on the bottom of the main button", "btnText", "btnB", 4.5],
  ["text on the page", "ink", "sky2", 4.5],
  ["soft text on the page", "muted", "sky1", 4.5],
  ["Cloudy's face on his body", "cloudyFace", "cloudyBody", 4.5],
  ["a game target's edge on the sky", "gameEdge", "sky2", 3],
];
// Ours: every text colour on every surface it is used on.
const OUR_PAIRS: [string, string, string, number][] = [
  ["text on the Light / Dark and Soft / Sharp pills", "ink", "line", 4.5],
  ...["sky1", "sky2", "tint", "tint2", "accentSoft", "sunSoft"].flatMap((bg): [string, string, string, number][] => [
    [`body text on ${bg}`, "ink", bg, 4.5],
    [`soft text on ${bg}`, "muted", bg, 4.5],
  ]),
  ["accent text on the page", "accentText", "sky1", 4.5],
  ["accent text on a pale chip (tint)", "accentText", "tint", 4.5],
  ["accent text on a pale chip (tint2)", "accentText", "tint2", 4.5],
  ["accent text on its pale wash (menu, soft buttons)", "accentText", "accentSoft", 4.5],
  ["a card colour on the text colour (inverted emergency button)", "paperSolid", "ink", 4.5],
  ["the focus ring (accent text) on the page", "accentText", "sky2", 3],
  // B137 (Update 5 spec 2): the newer tokens. Text on the sky scene (top and bottom), the chip, the menu pill.
  ...["skyTop", "skyBottom"].flatMap((bg): [string, string, string, number][] => [
    [`body text on ${bg}`, "ink", bg, 4.5],
    [`soft text on ${bg}`, "muted", bg, 4.5],
    [`accent text on ${bg}`, "accentText", bg, 4.5],
  ]),
  ["chip text on the chip", "chipInk", "chipBg", 4.5],
  ["menu text on the active pill (top)", "chipInk", "activeA", 4.5],
  ["menu text on the active pill (bottom)", "chipInk", "activeB", 4.5],
  ["the button's lower edge on the page", "edge", "skyBottom", 3],
  ...["tile1", "tile2", "tile3", "tile4"].map((bg): [string, string, string, number] => [`text on a ${bg} tile`, "ink", bg, 4.5]),
  // Cloudy's face on each of his forms (a drawing: 3:1).
  ...CLOUDY_TONE_FORMS.map((f): [string, string, string, number] => [`Cloudy's face on the ${f}`, "cloudyFace", `cl-${f}`, 3]),
];

describe("the 19 sets", () => {
  it("are Cloud Islands, Buddy, the two soft schemes, Warm Hills, Sky, Mint, Lilac, Peach in light and dark, and Night in dark", () => {
    expect(SETS.map((s) => s.join("."))).toEqual([
      "islands.light", "islands.dark", "buddy.light", "buddy.dark", "sky_soft.light", "sky_soft.dark", "valley_soft.light", "valley_soft.dark",
      "warm.light", "warm.dark", "sky.light", "sky.dark", "mint.light", "mint.dark", "lilac.light", "lilac.dark", "peach.light", "peach.dark", "night.dark",
    ]);
  });
  it("each has every token", () => {
    for (const [s, m] of SETS) expect(Object.keys(PALETTES[s][m]).sort()).toEqual([...TOKEN_NAMES].sort());
  });
  it("hold the demo's values exactly (the palette between PALETTES-START and PALETTES-END)", () => {
    const demo = readFileSync(new URL("../../../../docs/demo-2026-11-19/index.html", import.meta.url), "utf8");
    const between = (text: string) => text.slice(text.indexOf("const P = {"), text.indexOf("/* PALETTES-END */")).replace(/\s+/g, "");
    const ours = readFileSync(new URL("./theme.ts", import.meta.url), "utf8");
    expect(between(ours).length).toBeGreaterThan(5000);
    // B116 (Update 4 spec 7.1): Warm Hills light is white-warm; every other value stays the demo's.
    const WHITE_WARM: Record<string, string> = {
      sky1: "#FFFFFF", sky2: "#FFF7EA", paper: "rgba(255,255,255,.86)", paperSolid: "#FFFFFF", ink: "#3D2A1C", muted: "#6E5A47",
      accent: "#F29A4A", accentText: "#A8521C", btnA: "#FFC47E", btnB: "#F49B4B", btnText: "#3D2A1C", line: "#F0DFC4",
      sun: "#FFD36E", sunGlow: "#FFE9B8", hillFar: "#FCE9CC", hill1: "#F8D9A8", hill2: "#F4C68A", cloud: "#FCEBD3",
    };
    const d = between(demo);
    const start = d.indexOf("warm:{light:{");
    const end = d.indexOf("}", start);
    let warm = d.slice(start, end);
    for (const [k, v] of Object.entries(WHITE_WARM)) warm = warm.replace(new RegExp(`([{,])${k}:"[^"]*"`), `$1${k}:"${v}"`);
    expect(between(ours)).toBe(d.slice(0, start) + warm + d.slice(end));
    expect(PALETTES.warm.light.sky1).toBe("#FFFFFF");
  });
  it("Cloudy's face is the scheme's dark text colour in light and in dark mode", () => {
    expect(PALETTES.warm.dark.cloudyFace).toBe(PALETTES.warm.light.ink);
    expect(PALETTES.night.dark.cloudyFace).toBe("#2A2F5C");
  });
  it("Night's light set is its dark set", () => expect(PALETTES.night.light).toBe(PALETTES.night.dark));
  it("the soft schemes hold the Update 5 values; their dark sets are Sky's and Mint's", () => {
    expect(PALETTES.sky_soft.light).toMatchObject({
      skyTop: "#BFE0FA", skyBottom: "#EEF7FF", ink: "#17324D", muted: "#465E78", accentText: "#2361A5" /* the spec's #2463A8 is 4.45:1 on skyTop */, btnA: "#2F78C4", btnB: "#245FA3",
      edge: "#1B4E86", activeA: "#DCEEFF", activeB: "#C6E2FB", chipBg: "#DBEAFA", chipInk: "#1D528B", glow: "rgba(36,99,168,.20)",
      cloudyShade: "#C3D8EE", tile1: "#E6DEFF", tile2: "#FFF1B8", tile3: "#FFDDE8", tile4: "#D2F3E4",
    });
    expect(PALETTES.valley_soft.light).toMatchObject({
      skyTop: "#D6EEFB", skyBottom: "#F3FBF6", ink: "#17324D", muted: "#455F59", accentText: "#1F6F58", btnA: "#2A7F63", btnB: "#1F6A52",
      edge: "#17553F", activeA: "#E0F4E9", activeB: "#CBEBD8", chipBg: "#DBF0E4", chipInk: "#1A5E4A", glow: "rgba(31,111,88,.20)",
      cloudyShade: "#C9DFD4", tile1: "#E6DEFF", tile2: "#FFF1B8", tile3: "#D8ECFF", tile4: "#FFDDE8",
    });
    expect(PALETTES.sky_soft.dark).toMatchObject(PALETTES.sky.dark);
    expect(PALETTES.valley_soft.dark).toMatchObject(PALETTES.mint.dark);
  });
  it("nothing orange in the soft schemes (no colour with a hue between 15 and 45 degrees)", () => {
    const hue = (h: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (d < 0.08) return null; // grey or white: no hue
      const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (x * 60 + 360) % 360;
    };
    for (const s of ["sky_soft", "valley_soft"] as const)
      for (const [k, v] of Object.entries(PALETTES[s].light))
        if (v.startsWith("#")) {
          const h = hue(v);
          expect(h === null || h < 15 || h > 45, `${s} ${k} ${v}`).toBe(true);
        }
  });
  it("the old sets keep their look: the newer tokens come from their own colours", () => {
    expect(PALETTES.warm.light.skyTop).toBe(PALETTES.warm.light.sky1);
    expect(PALETTES.warm.light.chipInk).toBe(PALETTES.warm.light.accentText);
  });
  it("the CSS has a block for every scheme and mode", () => {
    for (const [s, m] of SETS) expect(THEME_CSS).toContain(`[data-scheme="${s}"][data-mode="${m}"]{`);
  });
});

describe("contrast in all 19 sets (WCAG 2.2 AA)", () => {
  // B173: text on the sky of Buddy and of Cloud Islands (page titles, the top bar, the landing page's first screen).
  for (const [look, SKY] of [["buddy", BUDDY_SKY], ["islands", ISLANDS_SKY]] as const) {
  for (const m of ["light", "dark"] as const)
    for (const bg of ["bSky1", "bSky2", "bHaze"]) it(`${look} ${m}: text on the sky (${bg}) ≥ 4.5:1`, () => expect(contrast(SKY[m].onSky, SKY[m][bg])).toBeGreaterThanOrEqual(4.5));
  for (const m of ["light", "dark"] as const)
    for (const bg of ["bWarm", "bRose"])
      for (const fg of ["ink", "muted", "accentText"] as const) it(`${look} ${m}: ${fg} on the warm light (${bg}) ≥ 4.5:1`, () => expect(contrast(PALETTES[look][m][fg], SKY[m][bg])).toBeGreaterThanOrEqual(4.5));
  for (const m of ["light", "dark"] as const)
    it(`${look} ${m}: the dark arrow on the orange round ≥ 4.5:1`, () => {
      for (const bg of ["sun", "sunGlow"] as const) expect(contrast(PALETTES[look][m].cloudyFace, PALETTES[look][m][bg])).toBeGreaterThanOrEqual(4.5);
    });
  }
  for (const [s, m] of SETS) {
    const t = tokensOf(s, m) as Record<string, string>;
    for (const [what, fg, bg, min] of [...SPEC_PAIRS, ...OUR_PAIRS])
      it(`${s} ${m}: ${what} ≥ ${min}:1`, () => expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min));
  }
});
// B109, Update 3 spec 5: every task colour stands out 3:1 from the game surfaces in all 11 sets, or it is drawn with
// a 2 px ring in the set's ink (which is at least 4.5:1 on those surfaces, above).
describe("task colours: 3:1 on the game surfaces, or a ring", () => {
  for (const [name, looks] of Object.entries(TASK_COLOURS))
    it(name, () => {
      for (const [s, m] of SETS) {
        const t = tokensOf(s, m) as Record<string, string>;
        const ring = ringsOf(s, m)[`ring-${name}`];
        for (const look of looks)
          for (const surface of TASK_SURFACES) {
            const best = Math.max(...look.map((c) => contrast(c, t[surface])));
            if (best >= 3) continue;
            expect(ring, `${name} in ${s} ${m} on ${surface}: ${best.toFixed(2)}:1 needs a ring`).toBe(t.ink);
            expect(contrast(ring, t[surface])).toBeGreaterThanOrEqual(3);
          }
        if (!taskRingOn(name, s, m)) expect(ring).toBe("transparent");
        expect(THEME_CSS).toContain(`--ring-${name}:${ring};`);
      }
    });

  it("the print on every note and coin is readable (4.5:1)", () => {
    for (const [v, c] of Object.entries(NOTE_COLOURS)) expect(contrast(NOTE_INK, c), v).toBeGreaterThanOrEqual(4.5);
  });

  it("every kind of task colour is drawn with its ring", () => {
    const SRC = join(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : /\.tsx$/.test(n) ? [join(d, n)] : []));
    const code = walk(SRC).map((p) => readSrc(p, "utf8")).join("\n");
    for (const kind of new Set(Object.keys(TASK_COLOURS).map((n) => n.split("-")[0]))) expect(code, kind).toMatch(new RegExp(`ringStyle\\([^)]*[\`"]${kind}-`));
  });
});
