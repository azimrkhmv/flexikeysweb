// B173 D1: the colours of the three draft directions (docs/redesign/D1-directions.md A2, B2, C2, A7, B7, C7).
// The only file of /dev/directions with colours; the rest uses `var(--d-…)`. Deleted after STOP 1.

import { PALETTES as SITE } from "@/lib/theme";

export type Dir = "a" | "b" | "c" | "d";

/** name: [light, dark]. One value = the same in both. */
type Palette = Record<string, readonly [string, string?]>;

const A: Palette = {
  page: ["#FFF0CF", "#241429"],
  cotton: ["#FFFBF6", "#38213F"],
  ink: ["#3B1F3A", "#FFF1E2"],
  muted: ["#6E4A63", "#D8BFD0"],
  firuza: ["#0B6B6B", "#7AD1C6"],
  firuzaDown: ["#084F50", "#5DB8AD"],
  onFiruza: ["#FFFBF6", "#241429"],
  stitch: ["#6E4465", "#CDB0CB"],
  focus: ["#3B1F3A", "#FFF1E2"],
  off: ["#EFE3C4", "#33203A"],
  saffron: ["#F8BF3C", "#7A5416"],
  lilac: ["#C79FE0", "#654A80"],
  clay: ["#F08F5F", "#8A4A2E"],
  pistachio: ["#B4CF7A", "#4F6130"],
  turquoise: ["#6CC5BB", "#1F6663"],
  blue: ["#8FB4E8", "#2F4A7E"],
  // Shadows: none in dark mode.
  shadow: ["#3B1F3A", "transparent"],
  // Cloudy, the same in light and dark.
  felt: ["#A6DDD4"],
  feltFoot: ["#8FD0C6"],
  feltLine: ["#3A938B"],
  thread: ["#6E4465"],
  patch: ["#F8BF3C"],
  cheek: ["#F4B08A"],
  face: ["#3B1F3A"],
  faceLight: ["#FFFBF6"],
  tongue: ["#F08F5F"],
};

const B: Palette = {
  page: ["#D2EDE0", "#1D1533"],
  tray: ["#AFDCC9", "#2A2048"],
  plate: ["#FFFFFF", "#3A2E5E"],
  key: ["#FFFFFF", "#3A2E5E"],
  keyWall: ["#6F5E92", "#9C8BD0"],
  ink: ["#2B1D45", "#F4EFFF"],
  muted: ["#5A4B78", "#C5BADF"],
  mango: ["#FFB938"],
  onMango: ["#2B1D45"],
  mangoWall: ["#99590A"],
  off: ["#E4EFEA", "#2F2650"],
  offWall: ["#B5CABF", "#463B70"],
  focus: ["#2B1D45", "#F4EFFF"],
  shine: ["#FFFFFF"],
  cream: ["#FFF1C2", "#5A4A1E"],
  creamWall: ["#806617", "#DCC27A"],
  lilac: ["#CDBFFF", "#4B3C86"],
  lilacWall: ["#6F5AB8", "#A997F0"],
  pink: ["#FFC0D2", "#6B3058"],
  pinkWall: ["#9A4B78", "#E58BB4"],
  lime: ["#D6EA8F", "#46551A"],
  limeWall: ["#5F7320", "#B3CC5A"],
  sky: ["#A8D8F8", "#1F4B70"],
  skyWall: ["#2F6E9E", "#6DB6E6"],
  aqua: ["#8FDDD6", "#1C5553"],
  aquaWall: ["#1F7672", "#62C7BE"],
  // Cloudy, the same in light and dark.
  puff: ["#A793F2"],
  puffWall: ["#6F5AB8"],
  shoe: ["#99590A"],
  face: ["#2B1D45"],
  faceLight: ["#FFFFFF"],
  tongue: ["#FFC0D2"],
};

const C: Palette = {
  page: ["#F7987A", "#3A1626"],
  cloud: ["#FFFFFF", "#263655"],
  ink: ["#17302E", "#F1F5FF"],
  inkDown: ["#2C4542", "#D5DDF0"],
  onInk: ["#FFFFFF", "#14203A"],
  muted: ["#4A625F", "#B9C6DE"],
  sun: ["#FFC44D"],
  onSun: ["#17302E", "#14203A"],
  off: ["#E6ECEA", "#33456B"],
  focus: ["#17302E", "#F1F5FF"],
  sunrise: ["#F7987A", "#3A1626"],
  sunriseTint: ["#FFE1D6", "#5A3340"],
  noon: ["#6DB4EA", "#0C2340"],
  noonTint: ["#D9ECFB", "#2F4B70"],
  dusk: ["#A697EA", "#1F1947"],
  duskTint: ["#E7E1FB", "#443D73"],
  meadow: ["#86C49A", "#0E2A22"],
  meadowTint: ["#DDF1E3", "#2B5145"],
  sunny: ["#FFC44D", "#362807"],
  sunnyTint: ["#FFEFC7", "#5B4A22"],
  lagoon: ["#62C3BF", "#0A2C2F"],
  // Cloudy: the big one is `cloud` + `ink`; in dark mode he has a moonlit edge.
  moonEdge: ["transparent", "#8FA3C6"],
  cheek: ["#FFC9B8", "#5A3340"],
  smallBody: ["#FFFFFF"],
  smallFace: ["#17302E"],
};

/** D, "Today, tidied": no colours of its own, only the real site's scheme (lib/theme.ts, `sky_soft`). */
const { light: day, dark: night } = SITE.sky_soft;
const D: Palette = {
  page: [day.skyBottom, night.sky1],
  skyTop: [day.skyTop, night.sky2],
  hill1: [day.hill1, night.hill1],
  hill2: [day.hill2, night.hill2],
  sun: [day.sunGlow, night.sunGlow],
  card: [day.paperSolid, night.paperSolid],
  cardLine: [day.cloudyLine, night.cloudyLine],
  ink: [day.ink, night.ink],
  muted: [day.muted, night.muted],
  blue: [day.accentText, night.accentText],
  btnA: [day.btnA, night.btnA],
  btnB: [day.btnB, night.btnB],
  onBtn: [day.btnText, night.btnText],
  edge: [day.edge, night.edge],
  // In dark mode the button is close to the card, so the light of its lower edge goes all round it.
  btnRing: ["transparent", night.edge],
  // The line of everything you can press.
  rim: [day.gameEdge, night.edge],
  focus: [day.ink, night.ink],
  chip: [day.chipBg, night.line],
  active: [day.activeB, night.btnA],
  chipInk: [day.chipInk, night.btnText],
  off: [day.sky2, night.line],
  lilac: [day.tile1, night.btnA],
  yellow: [day.tile2, night.btnA],
  right: [day.tile2, night.btnA],
  rightLine: [day.btnB, night.sun],
};

/** The plain bar on top. Not part of any direction. */
const BAR: Palette = { bar: ["#22252B"], barInk: ["#F5F6F8"], barOn: ["#F5F6F8"], barOnInk: ["#22252B"], barLine: ["#5B616C"] };

export const PALETTES: Record<Dir, Palette> = { a: A, b: B, c: C, d: D };

const vars = (p: Palette, dark: boolean) =>
  Object.entries(p)
    .map(([k, [light, night = light]]) => `--d-${k}:${dark ? night : light}`)
    .join(";");

/** Every colour as a CSS variable: `.dx-b` holds B's light set, `.dx-b[data-mode="dark"]` the dark one. */
export const TOKENS_CSS = [
  `.dx-bar{${vars(BAR, false)}}`,
  ...(["a", "b", "c", "d"] as const).flatMap((d) => [`.dx-${d}{${vars(PALETTES[d], false)}}`, `.dx-${d}[data-dark]{${vars(PALETTES[d], true)}}`]),
].join("\n");

/** The swatches of the style tile: a colour and the text or edge colour it carries. */
export const SWATCHES: Record<Dir, { name: string; with?: string; note: string }[]> = {
  a: [
    { name: "page", with: "ink", note: "page ground" },
    { name: "cotton", with: "ink", note: "cards, child tiles, second button" },
    { name: "firuza", with: "onFiruza", note: "main button, links" },
    { name: "ink", with: "page", note: "text and icons" },
    { name: "muted", with: "page", note: "second-line text" },
    { name: "stitch", with: "cotton", note: "running stitch" },
    { name: "saffron", with: "ink", note: "Attention" },
    { name: "lilac", with: "ink", note: "Memory" },
    { name: "clay", with: "ink", note: "Flexibility" },
    { name: "pistachio", with: "ink", note: "Reasoning" },
    { name: "turquoise", with: "ink", note: "Language" },
    { name: "blue", with: "ink", note: "Math" },
  ],
  b: [
    { name: "page", with: "ink", note: "page ground" },
    { name: "tray", with: "ink", note: "holds a group of keys" },
    { name: "plate", with: "ink", note: "flat reading card" },
    { name: "mango", with: "onMango", note: "the key to press now" },
    { name: "ink", with: "page", note: "text and icons" },
    { name: "muted", with: "page", note: "second-line text" },
    { name: "cream", with: "ink", note: "Attention" },
    { name: "lilac", with: "ink", note: "Memory" },
    { name: "pink", with: "ink", note: "Flexibility" },
    { name: "lime", with: "ink", note: "Reasoning" },
    { name: "sky", with: "ink", note: "Language" },
    { name: "aqua", with: "ink", note: "Math" },
  ],
  c: [
    { name: "cloud", with: "ink", note: "Cloudy, the sheet" },
    { name: "ink", with: "onInk", note: "text, main button" },
    { name: "muted", with: "cloud", note: "second-line text" },
    { name: "sun", with: "onSun", note: "today, a right answer" },
    { name: "sunriseTint", with: "ink", note: "a card on the cloud" },
    { name: "off", with: "muted", note: "disabled" },
    { name: "sunrise", with: "ink", note: "Flexibility, grown-ups" },
    { name: "noon", with: "ink", note: "Language" },
    { name: "dusk", with: "ink", note: "Memory" },
    { name: "meadow", with: "ink", note: "Reasoning" },
    { name: "sunny", with: "ink", note: "Attention" },
    { name: "lagoon", with: "ink", note: "Math" },
  ],
  d: [
    { name: "skyTop", with: "ink", note: "sky, top" },
    { name: "page", with: "ink", note: "sky, bottom" },
    { name: "card", with: "ink", note: "cards, second button" },
    { name: "btnA", with: "onBtn", note: "main button, top" },
    { name: "btnB", with: "onBtn", note: "main button, bottom" },
    { name: "rim", with: "card", note: "line of what you press" },
    { name: "ink", with: "page", note: "text and icons" },
    { name: "muted", with: "page", note: "second-line text" },
    { name: "blue", with: "page", note: "links, small line" },
    { name: "active", with: "chipInk", note: "menu, done" },
    { name: "right", with: "ink", note: "a right answer" },
    { name: "off", with: "muted", note: "disabled, tried" },
  ],
};

export const hex = (d: Dir, name: string, dark: boolean): string => {
  const [light, night = light] = PALETTES[d][name];
  return dark ? night : light;
};

/** WCAG contrast of two hex colours, e.g. 12.9. */
export function contrast(x: string, y: string): string {
  const lum = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(x), lum(y)].sort((p, q) => q - p);
  return ((hi + 0.05) / (lo + 0.05)).toFixed(1);
}
