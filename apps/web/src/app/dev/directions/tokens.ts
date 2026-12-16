// B173 D1: the colours of the three draft directions (docs/redesign/D1-directions.md A2, B2, C2, A7, B7, C7).
// The only file of /dev/directions with colours; the rest uses `var(--d-…)`. Deleted after STOP 1.

export type Dir = "a" | "b" | "c" | "d";
/** E to H, after the team's pictures: light only. */
export type Soft = "e" | "f" | "g" | "h";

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

/** D, "Today, tidied": today's blue, white and navy, with a real sky and a warm sun. */
const D: Palette = {
  skyTop: ["#7CC4F7", "#0F2558"],
  skyLow: ["#CDE9FD", "#2C5296"],
  puff: ["#EDF8FF", "#1C3C7A"],
  sun: ["#FFD35C", "#FFE0A0"],
  ring1: ["#FFEBB0", "#4F5E88"],
  ring2: ["#D3EDFC", "#22417F"],
  page: ["#E6F3FE", "#0D1833"],
  card: ["#FFFFFF", "#172750"],
  // Cloudy's bubble: at night lighter than the sky behind it.
  says: ["#FFFFFF", "#33509A"],
  ink: ["#12304F", "#F0F5FF"],
  muted: ["#46607C", "#BCCBE6"],
  blue: ["#1B5DBE", "#A5CBFF"],
  logo: ["#14498F", "#A5CBFF"],
  btn: ["#1B5DBE", "#2F6FD8"],
  btnDown: ["#123F86", "#1D4EA3"],
  // At night the main button needs a line against the sky.
  btnLine: ["#1B5DBE", "#7FB0FF"],
  onBtn: ["#FFFFFF"],
  onSun: ["#12304F"],
  // The line of everything you can press.
  rim: ["#1B5DBE", "#7FB0FF"],
  focus: ["#12304F", "#F0F5FF"],
  soft: ["#E4F2FE", "#233868"],
  skyChip: ["#9AD2FA", "#9AD2FA"],
  off: ["#DCEBF7", "#24386A"],
  right: ["#FFE59B", "#7A6428"],
  rightLine: ["#1B5DBE", "#FFE0A0"],
  shadow: ["#123F86", "#050B1C"],
  // Cloudy, the same in light and dark.
  cloudy: ["#FFFFFF"],
  shade: ["#CBE1F6"],
  cheek: ["#FFB4C0"],
  face: ["#12304F"],
  tongue: ["#FF8FA0"],
};

/** E, "Fresh": lime and soft green, pastel tiles, a yellow button. */
const E: Palette = {
  top1: ["#A5D884"],
  top2: ["#BFE79E"],
  lime1: ["#F0FCC4"],
  lime2: ["#DDF6A6"],
  leafLine: ["#A9D67A"],
  card: ["#FFFFFF"],
  ink: ["#1C2A1E"],
  muted: ["#4B5A4C"],
  green: ["#5DAE45"],
  greenInk: ["#2C7326"],
  greenRest: ["#B4DC9C"],
  onGreen: ["#FFFFFF"],
  ring: ["#97D276"],
  ringRest: ["#E2F4D4"],
  today1: ["#D4EFC0"],
  today2: ["#E4F6D6"],
  sun1: ["#FFF08A"],
  sun2: ["#FFE04A"],
  sunEdge: ["#A78A0C"],
  peach1: ["#FFF3DD"],
  peach2: ["#FFE6C2"],
  peachLine: ["#BE7E28"],
  orange: ["#EFA02B"],
  sky1: ["#E0F1FE"],
  sky2: ["#C6E5FB"],
  skyLine: ["#4B93C9"],
  water1: ["#9AD3F8"],
  water2: ["#6DBDF2"],
  pink1: ["#FFE9EC"],
  pink2: ["#FFD5DC"],
  pinkLine: ["#D4738A"],
  rose: ["#E4637F"],
  roseRest: ["#FBBFCB"],
  mint1: ["#E6F6D8"],
  mint2: ["#CFEBB8"],
  mintLine: ["#57983B"],
  line: ["#6B965E"],
  rest: ["#EFF3EA"],
  restLine: ["#CBD5C3"],
  nav: ["#F1F6EB"],
  focus: ["#1C2A1E"],
  shadow: ["#2E5A20"],
  all1: ["#EDFCBE"],
  all2: ["#D3F09C"],
  status: ["#1C2A1E"],
  lit: ["#FFFFFF"],
  body: ["#FBFDFB"],
  shade: ["#DCE9E4"],
  deep: ["#A3C3B8"],
  bounce: ["#FFF1B8"],
  cheek: ["#FFA99B"],
  face: ["#1E3320"],
};

/** F, "Buddy": indigo that melts into lavender, warm peach low on the page. */
const F: Palette = {
  page: ["#F6F5FD"],
  card: ["#FFFFFF"],
  ink: ["#1B1842"],
  muted: ["#57547A"],
  sky1: ["#433CA6"],
  sky2: ["#605AC7"],
  sky3: ["#A9A4E8"],
  haze: ["#875BD4"],
  glow: ["#FFC3D6"],
  warm: ["#FFD6BF"],
  rose: ["#FBD3E6"],
  onSky: ["#FFFFFF"],
  main1: ["#5B52D6"],
  main2: ["#3A32AC"],
  sun: ["#FF8B3D"],
  sun2: ["#FFC27A"],
  onSun: ["#1B1842"],
  ok: ["#17804F"],
  line: ["#DEDBF5"],
  edge: ["#7C75D4"],
  tint: ["#EFEDFB"],
  tint2: ["#E2DFF9"],
  focus: ["#1B1842"],
  shadow: ["#2A2380"],
  all1: ["#E9E7FA"],
  all2: ["#FBE4DA"],
  status: ["#FFFFFF"],
  // Cloudy: light, body, shade, deep shade, the warm light from below.
  lit: ["#FFFFFF"],
  body: ["#F1EFFF"],
  shade: ["#C3BDF2"],
  deep: ["#8F86DC"],
  bounce: ["#FFC9B0"],
  cheek: ["#FF9DB0"],
  face: ["#1D1A4B"],
};

/** G, "Dream": pale sky, lavender and peach behind frosted glass; violet to press. */
const G: Palette = {
  page: ["#F3F2FD"],
  sky: ["#B6DCFA"],
  lilac: ["#DDD5FC"],
  lilac2: ["#E3DAFD"],
  peach: ["#FFE3CC"],
  card: ["#FFFFFF"],
  ink: ["#16132E"],
  muted: ["#565272"],
  main1: ["#5B39E6"],
  main2: ["#8458F2"],
  onMain: ["#FFFFFF"],
  violet: ["#6544E8"],
  green: ["#1E8A54"],
  orange: ["#C0660A"],
  blue: ["#2772CC"],
  rest: ["#DBD6F2"],
  line: ["#9284DC"],
  line2: ["#DDD8F4"],
  tint: ["#ECE6FE"],
  focus: ["#16132E"],
  shadow: ["#3B2A9A"],
  ballMid: ["#E6E2FF"],
  ballSky: ["#9CCBFA"],
  ballViolet: ["#BBA4FB"],
  ballPink: ["#FFC2CF"],
  all1: ["#D5DDE6"],
  all2: ["#E9DDD3"],
  status: ["#16132E"],
  lit: ["#FFFFFF"],
  body: ["#F5F6FF"],
  shade: ["#CBD0FA"],
  deep: ["#9C97EC"],
  bounce: ["#FFD0D6"],
  cheek: ["#FF9DB6"],
  face: ["#221A52"],
};

/** H, "Blossom": pink, near white, periwinkle; coral to press. */
const H: Palette = {
  page: ["#FBF6FB"],
  pink: ["#F8C6DA"],
  sky: ["#C3CEFB"],
  card: ["#FFFFFF"],
  ink: ["#17142A"],
  grey: ["#5A5571"],
  muted: ["#4F4B67"],
  main1: ["#DC2B55"],
  main2: ["#D43C18"],
  onMain: ["#FFFFFF"],
  rose: ["#B02A63"],
  violet1: ["#5A48DC"],
  violet2: ["#8A50E2"],
  pinkCard: ["#FCDCE8"],
  disc1: ["#DCE9FA"],
  disc2: ["#B4CDEC"],
  discPink1: ["#FCE0EA"],
  discPink2: ["#F4B3CC"],
  dot1: ["#F3A6D6"],
  dot2: ["#B48CF2"],
  dot3: ["#4A63E6"],
  dot4: ["#27B3C4"],
  line: ["#8B83C4"],
  line2: ["#CFCAE8"],
  focus: ["#17142A"],
  shadow: ["#4A3A90"],
  all1: ["#F6D5E2"],
  all2: ["#D3DAF8"],
  status: ["#17142A"],
  lit: ["#FFFFFF"],
  body: ["#FFF8FB"],
  shade: ["#E6D6F4"],
  deep: ["#A9A6F0"],
  bounce: ["#FFC4D6"],
  cheek: ["#FF8FB0"],
  face: ["#26203F"],
};

/** The small soft pictures of E to H (Pics.tsx): light, middle and dark of each colour. */
const PICS: Palette = {
  apple1: ["#FF9C8A"], apple2: ["#F24F45"], apple3: ["#C22B38"],
  leaf1: ["#A9E58A"], leaf2: ["#55B454"], leaf3: ["#2F8A48"],
  wood: ["#8A5A3C"],
  cat1: ["#FFD79A"], cat2: ["#FFA94E"], cat3: ["#EA7F30"],
  fish1: ["#9FE6FF"], fish2: ["#45B4F7"], fish3: ["#2A7BDB"],
  gold1: ["#FFF2AE"], gold2: ["#FFCF45"], gold3: ["#F19C22"],
  violet1: ["#CFC3FF"], violet2: ["#8F79F6"], violet3: ["#5F45D2"],
  pink1: ["#FFD0DF"], pink2: ["#FF8DB1"], pink3: ["#E2547F"],
  skin1: ["#FFE6CF"], skin2: ["#FFC898"], skin3: ["#F0A06C"],
  paper1: ["#FFFFFF"], paper2: ["#F0EEFA"], paper3: ["#CFCBE8"],
  dark: ["#2A2350"],
};

/** The plain bar on top. Not part of any direction. */
const BAR: Palette = { bar: ["#22252B"], barInk: ["#F5F6F8"], barOn: ["#F5F6F8"], barOnInk: ["#22252B"], barLine: ["#5B616C"] };

export const PALETTES: Record<Dir, Palette> = { a: A, b: B, c: C, d: D };
export const SOFT: Partial<Record<Soft, Palette>> = { e: E, f: F, g: G, h: H };

const vars = (p: Palette, dark: boolean) =>
  Object.entries(p)
    .map(([k, [light, night = light]]) => `--d-${k}:${dark ? night : light}`)
    .join(";");

/** Every colour as a CSS variable: `.dx-b` holds B's light set, `.dx-b[data-mode="dark"]` the dark one. */
export const TOKENS_CSS = [
  `.dx-bar{${vars(BAR, false)}}`,
  ...(["a", "b", "c", "d"] as const).flatMap((d) => [`.dx-${d}{${vars(PALETTES[d], false)}}`, `.dx-${d}[data-dark]{${vars(PALETTES[d], true)}}`]),
  `.dx-soft{${vars(PICS, false)}}`,
  ...Object.entries(SOFT).map(([d, p]) => `.dx-${d}{${vars(p, false)}}`),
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
    { name: "skyLow", with: "ink", note: "sky, low" },
    { name: "card", with: "ink", note: "cards, sheet" },
    { name: "soft", with: "ink", note: "rows inside a card" },
    { name: "btn", with: "onBtn", note: "main button" },
    { name: "btnDown", with: "onBtn", note: "main button, pressed" },
    { name: "rim", with: "card", note: "line of what you press" },
    { name: "ink", with: "card", note: "text and icons" },
    { name: "muted", with: "card", note: "second-line text" },
    { name: "sun", with: "onSun", note: "the sun, today, done" },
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
