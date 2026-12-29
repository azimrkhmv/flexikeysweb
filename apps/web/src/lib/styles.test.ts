import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_CSS } from "./theme";

// B108, Update 3 spec 3: Soft and Sharp. Soft is the default; both styles are defined; blur only on the header, the
// page background clouds and the scenery (never cards, text, buttons or game targets).

const SRC = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const css = readFileSync(join(SRC, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
// B138 (Update 5 spec 3): the sky scene's clouds and far hill, and the one frosted main panel (the only backdrop-filter in the two soft schemes).
const BLUR_ALLOWED = [".fk-header", ".fk-skycloud", ".fk-hill", ".fk-vcloud", ".fk-scene-cloud", ".fk-scene-bed", ".fk-scene-valley", ".fk-panel", ".fk-cloudy[data-misty]"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "server" && dir.endsWith(`${sep}lib`) ? [] : files(p);
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

// B251: a distance once took the name `--edge` inside the games, and every line drawn in the colour of that name was
// gone there: the places of the puzzle, the edge of the cards, the dots of the steps.
describe("the look's names", () => {
  it("only the look sets one of its colours, or a rule that puts another of its colours there", () => {
    const names = new Set([...THEME_CSS.matchAll(/(--[\w-]+):/g)].map((m) => m[1]));
    expect(names.has("--edge")).toBe(true);
    const set = (text: string, where: string) =>
      [...text.matchAll(/(--[\w-]+)["']?\]?\s*:\s*["'`]?(?:var\((--[\w-]+)\))?/g)].filter((m) => names.has(m[1]) && !names.has(m[2])).map((m) => `${where} ${m[1]}`);
    expect(set(css, "globals.css")).toEqual([]);
    const code = files(SRC).filter((p) => !p.endsWith(`lib${sep}theme.ts`));
    expect(code.flatMap((p) => set(readFileSync(p, "utf8"), relative(SRC, p)))).toEqual([]);
  });
});

describe("Soft and Sharp", () => {
  it("the page starts in Soft", () => {
    expect(readFileSync(join(SRC, "app/layout.tsx"), "utf8")).toMatch(/data-style="soft"/);
    expect(css).toMatch(/:root, \[data-style="soft"\] \{ --soft: 1; --sharp: 0;/);
    expect(css).toMatch(/\[data-style="sharp"\] \{ --soft: 0; --sharp: 1;/);
  });

  it("the shared parts switch with the style", () => {
    for (const sel of [".fk-btn", ".fk-btn-2", ".fk-card", ".fk-rim", ".fk-vista", ".fk-sunny", ".fk-hill", ".fk-puff"]) {
      const rule = css.match(new RegExp(`(?:^|\\n|\\s)${sel.replace(".", "\\.")} \\{([^}]*)\\}`))?.[1] ?? "";
      expect(rule, sel).toMatch(/var\(--(soft|sharp)\)/);
    }
    expect(css).toMatch(/\[data-style="sharp"\] \.fk-header \{/);
  });

  it("a button's outline is a border: Firefox drops a side of a thin inner shadow on half a pixel (B250)", () => {
    expect(css).not.toMatch(/inset 0 0 0 1\.5px/);
  });

  it("blur only on the header, the page background clouds and the scenery", () => {
    const bad: string[] = [];
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/\bblur\(/.test(m[2])) continue;
      const sel = m[1].trim();
      if (!sel.split(",").every((s) => BLUR_ALLOWED.some((a) => s.includes(a)))) bad.push(sel);
    }
    expect(bad).toEqual([]);
    const tsx = files(SRC)
      .filter((p) => /(?<![.\w])(backdrop-)?blur(-\w+)?\b(?!\()|filter:\s*["'`]?blur|feGaussianBlur/.test(readFileSync(p, "utf8").replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "")))
      .map((p) => relative(SRC, p).split(sep).join("/"));
    expect(tsx).toEqual([]);
  });
});
