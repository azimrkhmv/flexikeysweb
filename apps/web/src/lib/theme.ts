/**
 * The colour tokens (B107, Update 3 spec 2, 19 Nov 2026). The only file in `src` that defines colours of the look;
 * everything else uses these tokens through CSS variables (`var(--paperSolid)`) or the Tailwind colours mapped onto
 * them in globals.css (`bg-surface`, `text-ink`…). `noRawColours.test.ts` keeps it that way.
 *
 * Six schemes: Warm Hills (default), Sky, Mint, Lilac, Peach (each light and dark) and Night (dark only): 11 sets.
 * The values in `P` are copied exactly from the approved demo (docs/demo-2026-11-19, between PALETTES-START and
 * PALETTES-END), and `cloudyFace` from the lines after it. Do not change one without the contrast test
 * (`theme.test.ts`) passing.
 *
 * `THEME_CSS` turns every set into CSS variables on `[data-scheme][data-mode]` (lib/appearance.ts sets the
 * attributes on <html>; the Cloudy test page sets them on sections).
 */
import { TASK_COLOURS, VISION_COLOURS } from "@/content/taskColors";

/** Cloud Islands first (the default, chosen 23 Dec 2026), then B173's Buddy, then B137's two soft schemes, then the 19 Nov six. */
export const SCHEMES = ["islands", "buddy", "sky_soft", "valley_soft", "warm", "sky", "mint", "lilac", "peach", "night"] as const;
export type Scheme = (typeof SCHEMES)[number];
/** The look of new accounts, the landing page, sign-up and log-in (B173; Clear sky — soft before, B137). */
export const DEFAULT_SCHEME: Scheme = "islands";
export const MODES = ["light", "dark"] as const;
export type Mode = (typeof MODES)[number];
/** Schemes with a light version (Night is dark only). */
export const DAY_SCHEMES: readonly Scheme[] = ["islands", "buddy", "sky_soft", "valley_soft", "warm", "sky", "mint", "lilac", "peach"];

/** The tokens of one set (spec 2.1; B137 added the second row's last line). */
export const TOKEN_NAMES = [
  "sky1", "sky2", "paper", "paperSolid", "ink", "muted", "accent", "accentText", "btnA", "btnB", "btnText", "line", "edge",
  "sun", "sunGlow", "hillFar", "hill1", "hill2", "tree1", "tree2", "trunk", "cloud",
  "cloudyBody", "cloudyShade", "cloudyLine", "cloudyFace", "cheek", "gameCloud", "gameEdge", "shadow",
  "skyTop", "skyBottom", "activeA", "activeB", "chipBg", "chipInk", "glow", "tile1", "tile2", "tile3", "tile4",
  "spark1", "spark2", "spark3",
] as const;
export type TokenName = (typeof TOKEN_NAMES)[number];
export type Tokens = Record<TokenName, string>;
/** The 19 Nov tokens (the demo's palette has these). */
type BaseTokens = Omit<Tokens, "cloudyFace" | "skyTop" | "skyBottom" | "activeA" | "activeB" | "chipBg" | "chipInk" | "glow" | "tile1" | "tile2" | "tile3" | "tile4" | "spark1" | "spark2" | "spark3">;
/** B139 (Update 5 spec 4.2): the three sparkles round Cloudy (yellow, lilac, pink), the same in every scheme. */
const SPARKS = { spark1: "#F2C94C", spark2: "#B8A6FF", spark3: "#F2A6BF" };

/* PALETTES-START (copied from docs/demo-2026-11-19/index.html; Warm Hills light changed to white-warm, B116, Update 4 spec 7.1) */
const P = {
  warm:{
    light:{sky1:"#FFFFFF",sky2:"#FFF7EA",paper:"rgba(255,255,255,.86)",paperSolid:"#FFFFFF",ink:"#3D2A1C",muted:"#6E5A47",accent:"#F29A4A",accentText:"#A8521C",btnA:"#FFC47E",btnB:"#F49B4B",btnText:"#3D2A1C",line:"#F0DFC4",edge:"#6B4426",sun:"#FFD36E",sunGlow:"#FFE9B8",hillFar:"#FCE9CC",hill1:"#F8D9A8",hill2:"#F4C68A",tree1:"#D99B60",tree2:"#C7864C",trunk:"#9A6B47",cloud:"#FCEBD3",cloudyBody:"#FFFFFF",cloudyShade:"#F6DDBF",cloudyLine:"#C59A74",cheek:"#F7B9A2",gameCloud:"#FFFFFF",gameEdge:"#A06A40",shadow:"150,90,40"},
    dark:{sky1:"#241A13",sky2:"#34261B",paper:"rgba(52,39,29,.86)",paperSolid:"#33261C",ink:"#FBEBD9",muted:"#CDB59C",accent:"#F0A766",accentText:"#FFC791",btnA:"#6E4C30",btnB:"#5D3F27",btnText:"#FFF1E2",line:"#4A3828",edge:"#F0A766",sun:"#F7E3C0",sunGlow:"#CDB48C",hillFar:"#4A3526",hill1:"#3F2D20",hill2:"#35251A",tree1:"#6B4B2F",tree2:"#5C3F27",trunk:"#2F2116",cloud:"#4A3828",cloudyBody:"#FFF3E6",cloudyShade:"#E9D3BC",cloudyLine:"#A88466",cheek:"#E2A58F",gameCloud:"#B08E6E",gameEdge:"#E9C9A6",shadow:"0,0,0"}},
  sky:{
    light:{sky1:"#F0F6FE",sky2:"#DCEAFB",paper:"rgba(255,255,255,.86)",paperSolid:"#FFFFFF",ink:"#1F2A4F",muted:"#56627F",accent:"#6F8EDB",accentText:"#3A55AF",btnA:"#CFDDF9",btnB:"#AFC6F3",btnText:"#1B2858",line:"#DCE6F5",edge:"#34447F",sun:"#FFF7DE",sunGlow:"#FFF0BF",hillFar:"#DCE8F9",hill1:"#C5D9F5",hill2:"#A9C5EF",tree1:"#8DAEE4",tree2:"#7497D8",trunk:"#6F82AA",cloud:"#FFFFFF",cloudyBody:"#FFFFFF",cloudyShade:"#D9E5F7",cloudyLine:"#8FA4CF",cheek:"#F4C6D3",gameCloud:"#FFFFFF",gameEdge:"#5F77B0",shadow:"50,80,150"},
    dark:{sky1:"#141B2F",sky2:"#1F2A47",paper:"rgba(31,41,68,.86)",paperSolid:"#1F2944",ink:"#E8EEFC",muted:"#AAB6D3",accent:"#8EA9F0",accentText:"#B7C9FF",btnA:"#3D5189",btnB:"#32457C",btnText:"#EEF3FF",line:"#2C3A60",edge:"#8EA9F0",sun:"#EDEFD8",sunGlow:"#BFC4B0",hillFar:"#2B3A64",hill1:"#233158",hill2:"#1C284B",tree1:"#34477A",tree2:"#2C3D6C",trunk:"#1A2340",cloud:"#2C3A63",cloudyBody:"#EEF3FF",cloudyShade:"#C9D6F2",cloudyLine:"#8496C4",cheek:"#D8AFC4",gameCloud:"#8A9DCB",gameEdge:"#C9D6F2",shadow:"0,0,0"}},
  mint:{
    light:{sky1:"#EEF9F3",sky2:"#D8F0E3",paper:"rgba(255,255,255,.86)",paperSolid:"#FFFFFF",ink:"#1E3A35",muted:"#536D66",accent:"#4FAE8C",accentText:"#1C7560",btnA:"#CBEEDC",btnB:"#A9E0C5",btnText:"#15392F",line:"#D5ECDF",edge:"#2C5A4E",sun:"#FFF5CF",sunGlow:"#FFEDB0",hillFar:"#D9F1E4",hill1:"#BFE5CF",hill2:"#A0D7B9",tree1:"#72C09B",tree2:"#5AAA86",trunk:"#7D8F72",cloud:"#FFFFFF",cloudyBody:"#FFFFFF",cloudyShade:"#D3ECDF",cloudyLine:"#84B39D",cheek:"#F5C7C0",gameCloud:"#FFFFFF",gameEdge:"#4A8569",shadow:"40,110,80"},
    dark:{sky1:"#10221B",sky2:"#183127",paper:"rgba(26,48,41,.86)",paperSolid:"#1A3029",ink:"#E3F5EC",muted:"#A3C4B6",accent:"#6CCAA5",accentText:"#A0E6C9",btnA:"#2E614D",btnB:"#255342",btnText:"#EAFBF3",line:"#284A3D",edge:"#6CCAA5",sun:"#EFF2D6",sunGlow:"#C2C8A8",hillFar:"#264E3E",hill1:"#1F4235",hill2:"#19382C",tree1:"#2E6650",tree2:"#275944",trunk:"#15291F",cloud:"#24473A",cloudyBody:"#EFFBF5",cloudyShade:"#C8E8D8",cloudyLine:"#7FB59D",cheek:"#D9AFA8",gameCloud:"#7FB49D",gameEdge:"#C8E8D8",shadow:"0,0,0"}},
  lilac:{
    light:{sky1:"#F7F3FD",sky2:"#E9E0F9",paper:"rgba(255,255,255,.86)",paperSolid:"#FFFFFF",ink:"#2B2550",muted:"#625B7E",accent:"#9278D9",accentText:"#6245B5",btnA:"#E2D8F8",btnB:"#CDBDF2",btnText:"#2A2055",line:"#E6DEF6",edge:"#4A3F7A",sun:"#FCF1F8",sunGlow:"#F6E1F1",hillFar:"#ECE5FA",hill1:"#DCD0F5",hill2:"#C8B8EE",tree1:"#AC96DF",tree2:"#957CD2",trunk:"#7D6C9F",cloud:"#FFFFFF",cloudyBody:"#FFFFFF",cloudyShade:"#E3D8F6",cloudyLine:"#A493CF",cheek:"#F2C3DD",gameCloud:"#FFFFFF",gameEdge:"#7862B8",shadow:"90,60,150"},
    dark:{sky1:"#1B1630",sky2:"#292246",paper:"rgba(40,33,66,.86)",paperSolid:"#282142",ink:"#F0EBFF",muted:"#BDB3DD",accent:"#B59CF0",accentText:"#D3C3FF",btnA:"#503F89",btnB:"#44357C",btnText:"#F6F2FF",line:"#3A3066",edge:"#B59CF0",sun:"#F4EEF8",sunGlow:"#C9C0D6",hillFar:"#3A3068",hill1:"#31285A",hill2:"#29214E",tree1:"#4A3C7E",tree2:"#403472",trunk:"#221B3D",cloud:"#3A3066",cloudyBody:"#F6F2FF",cloudyShade:"#D8CDF3",cloudyLine:"#9D8CCF",cheek:"#D9AED0",gameCloud:"#A391D1",gameEdge:"#D8CDF3",shadow:"0,0,0"}},
  peach:{
    light:{sky1:"#FFF4F0",sky2:"#FFE1D8",paper:"rgba(255,252,250,.88)",paperSolid:"#FFFCFA",ink:"#4A2A28",muted:"#7A5C58",accent:"#EC8E7D",accentText:"#AA4A3C",btnA:"#FFD8CD",btnB:"#FABCAC",btnText:"#47231F",line:"#F7E0D9",edge:"#7A3E34",sun:"#FFEBC2",sunGlow:"#FFDDA3",hillFar:"#FFE6DE",hill1:"#FDD2C5",hill2:"#F6B9A8",tree1:"#E99D8C",tree2:"#D98371",trunk:"#9F6D62",cloud:"#FFFFFF",cloudyBody:"#FFFFFF",cloudyShade:"#F8DBD2",cloudyLine:"#CF968B",cheek:"#F6B0A6",gameCloud:"#FFFFFF",gameEdge:"#A5615A",shadow:"160,80,60"},
    dark:{sky1:"#27191A",sky2:"#382324",paper:"rgba(53,34,34,.86)",paperSolid:"#352222",ink:"#FCEAE6",muted:"#D2B0AA",accent:"#F4A493",accentText:"#FFC6B8",btnA:"#713F38",btnB:"#62352F",btnText:"#FFF0EC",line:"#4A302D",edge:"#F4A493",sun:"#F8E6CF",sunGlow:"#CDB79E",hillFar:"#553534",hill1:"#4A2D2B",hill2:"#3F2624",tree1:"#6B3E38",tree2:"#5D342F",trunk:"#2F1C1B",cloud:"#4A302D",cloudyBody:"#FFF2EE",cloudyShade:"#F0D2CA",cloudyLine:"#C08E85",cheek:"#E7A79C",gameCloud:"#C69488",gameEdge:"#F0D2CA",shadow:"0,0,0"}},
  night:{
    dark:{sky1:"#171C38",sky2:"#262D5C",paper:"rgba(38,45,82,.86)",paperSolid:"#262D52",ink:"#EEF0FF",muted:"#B3B9DA",accent:"#9FB2FF",accentText:"#C3CEFF",btnA:"#4C5799",btnB:"#3E4886",btnText:"#F3F5FF",line:"#353E70",edge:"#9FB2FF",sun:"#F3EED5",sunGlow:"#CFCBB0",hillFar:"#343D72",hill1:"#2B3366",hill2:"#232A57",tree1:"#3C4C84",tree2:"#334177",trunk:"#252C55",cloud:"#3B447A",cloudyBody:"#EDF0FF",cloudyShade:"#C8CEF2",cloudyLine:"#8F9AD3",cheek:"#C9A9D9",gameCloud:"#8C95CF",gameEdge:"#DDE1FF",shadow:"5,8,25"}}
};
/* PALETTES-END */

/**
 * B137 (Update 5 spec 2, 29 Nov 2026): Clear sky — soft and Green valley — soft. The spec's table gives their light
 * values (`skyTop` … `tile4`, and ink, muted, accentText = "primary", btnA / btnB, edge, cloudyShade); the other
 * tokens are ours, in the same calm colours, nothing orange. Clear sky's primary is #2361A5, not the spec's #2463A8:
 * that reached 4.45:1 on the sky's top colour (#BFE0FA), under the 4.5:1 for text (spec: the contrast test decides). The spec has no dark version: in dark mode they show
 * Sky's and Mint's dark sets (unchanged).
 */
const SOFT = {
  sky_soft: {sky1:"#EEF7FF",sky2:"#DCEEFC",paper:"rgba(255,255,255,.86)",paperSolid:"#FFFFFF",ink:"#17324D",muted:"#465E78",accent:"#5B9BE0",accentText:"#2361A5",btnA:"#2F78C4",btnB:"#245FA3",btnText:"#FFFFFF",line:"#D9E8F6",edge:"#1B4E86",sun:"#FFE89A",sunGlow:"#FFF6C9",hillFar:"#DDEEFC",hill1:"#C9E2F8",hill2:"#B2D4F3",tree1:"#9CC3EA",tree2:"#86B3E3",trunk:"#7F9CBD",cloud:"#FFFFFF",cloudyBody:"#FFFFFF",cloudyShade:"#C3D8EE",cloudyLine:"#9DB8D6",cheek:"#F4A9B5",gameCloud:"#FFFFFF",gameEdge:"#3E6FA3",shadow:"36,99,168",
    skyTop:"#BFE0FA",skyBottom:"#EEF7FF",activeA:"#DCEEFF",activeB:"#C6E2FB",chipBg:"#DBEAFA",chipInk:"#1D528B",glow:"rgba(36,99,168,.20)",tile1:"#E6DEFF",tile2:"#FFF1B8",tile3:"#FFDDE8",tile4:"#D2F3E4"},
  valley_soft: {sky1:"#F3FBF6",sky2:"#E2F4EA",paper:"rgba(255,255,255,.86)",paperSolid:"#FFFFFF",ink:"#17324D",muted:"#455F59",accent:"#4FAE8C",accentText:"#1F6F58",btnA:"#2A7F63",btnB:"#1F6A52",btnText:"#FFFFFF",line:"#D6ECDF",edge:"#17553F",sun:"#FFE89A",sunGlow:"#FFF6C9",hillFar:"#C3E6CF",hill1:"#A4D8B6",hill2:"#86C9A0",tree1:"#7CC097",tree2:"#6AB487",trunk:"#5F9E78",cloud:"#FFFFFF",cloudyBody:"#FFFFFF",cloudyShade:"#C9DFD4",cloudyLine:"#9CC2AE",cheek:"#F4A9B5",gameCloud:"#FFFFFF",gameEdge:"#2F7A5E",shadow:"31,111,88",
    skyTop:"#D6EEFB",skyBottom:"#F3FBF6",activeA:"#E0F4E9",activeB:"#CBEBD8",chipBg:"#DBF0E4",chipInk:"#1A5E4A",glow:"rgba(31,111,88,.20)",tile1:"#E6DEFF",tile2:"#FFF1B8",tile3:"#D8ECFF",tile4:"#FFDDE8"},
};

/**
 * B173: Buddy (option F, docs/redesign/D1-directions.md part 4b; chosen 22 Dec 2026). An indigo sky that melts into
 * lavender, white cards, a warm light low on the page. The dark set is ours (the option had none): the same night sky.
 */
const BUDDY: Record<Mode, BaseTokens & Partial<Tokens>> = {
  light: {sky1:"#F6F5FD",sky2:"#ECE9FB",paper:"rgba(255,255,255,.96)",paperSolid:"#FFFFFF",ink:"#1B1842",muted:"#57547A",accent:"#7C75D4",accentText:"#3A32AC",btnA:"#5B52D6",btnB:"#3A32AC",btnText:"#FFFFFF",line:"#DEDBF5",edge:"#7C75D4",sun:"#FF8B3D",sunGlow:"#FFC27A",hillFar:"#E9E7FA",hill1:"#D4CFF6",hill2:"#B9B2EE",tree1:"#9D94E2",tree2:"#857BD6",trunk:"#7F78B8",cloud:"#FFFFFF",cloudyBody:"#F1EFFF",cloudyShade:"#C3BDF2",cloudyLine:"#8F86DC",cheek:"#FF9DB0",gameCloud:"#FFFFFF",gameEdge:"#6A62C4",shadow:"42,35,128",
    skyTop:"#E2DFF9",skyBottom:"#F6F5FD",activeA:"#E9E6FE",activeB:"#DAD6FB",chipBg:"#E2DFF9",chipInk:"#3A32AC",glow:"rgba(42,35,128,.18)",tile1:"#E6E2FF",tile2:"#FFE9D6",tile3:"#FFE0EC",tile4:"#DDF1FF"},
  dark: {sky1:"#16132E",sky2:"#1D1940",paper:"rgba(36,31,74,.96)",paperSolid:"#241F4A",ink:"#F1EFFF",muted:"#BCB6DF",accent:"#9D94F2",accentText:"#CBC5FF",btnA:"#6258DA",btnB:"#4F46C4",btnText:"#FFFFFF",line:"#373063",edge:"#8F86E6",sun:"#FF9A57",sunGlow:"#FFC88A",hillFar:"#2E2759",hill1:"#3A3270",hill2:"#463C85",tree1:"#5A4FA3",tree2:"#4E4493",trunk:"#241F4A",cloud:"#3A3270",cloudyBody:"#F1EFFF",cloudyShade:"#C3BDF2",cloudyLine:"#8F86DC",cheek:"#FF9DB0",gameCloud:"#8A81CC",gameEdge:"#C3BDF2",shadow:"5,3,20",
    skyTop:"#2A2465",skyBottom:"#16132E",activeA:"#3F3780",activeB:"#372F72",chipBg:"#3A3270",chipInk:"#E3DFFF",glow:"rgba(5,3,20,.4)",tile1:"#3A3270",tile2:"#4A3350",tile3:"#4B2F55",tile4:"#2C3C6B"},
};
const BUDDY_FACE = "#1D1A4B";
/** Buddy's sky (globals.css): the text on it is always `onSky`, on `bSky1` and `bSky2` only (contrast test). */
export const BUDDY_SKY: Record<Mode, Record<string, string>> = {
  light: {onSky:"#FFFFFF",bSky1:"#433CA6",bSky2:"#605AC7",bSky3:"#A9A4E8",bHaze:"#7550CC",bGlow:"#FFC3D6",bWarm:"#FFE3D4",bRose:"#FBE1EE"},
  dark: {onSky:"#FFFFFF",bSky1:"#221C57",bSky2:"#332B7A",bSky3:"#3D3577",bHaze:"#4E3488",bGlow:"#7C4A78",bWarm:"#2E1F3C",bRose:"#2B1F47"},
};
/**
 * Cloud Islands (chosen 23 Dec 2026): a pale turquoise sky that melts into warm peach, white cards, deep teal buttons,
 * honey for the sun (never coral: `sun` lights the child's cards too, and rule 7 allows no red there). Dark is the same sky at dusk with warm lantern light. Text on its light sky is dark.
 */
const ISLANDS: Record<Mode, BaseTokens & Partial<Tokens>> = {
  light: {sky1:"#F2FAF9",sky2:"#E2F4F2",paper:"rgba(255,255,255,.96)",paperSolid:"#FFFFFF",ink:"#123F4A",muted:"#456069",accent:"#4FA9B4",accentText:"#0F5C6B",btnA:"#157080",btnB:"#0F5C6B",btnText:"#FFFFFF",line:"#D3EAEA",edge:"#3E8E9A",sun:"#F7BE62",sunGlow:"#FFE0A3",hillFar:"#E0F3F1",hill1:"#C4E7E6",hill2:"#A5D8DA",tree1:"#8FD08C",tree2:"#4F9F78",trunk:"#8B5A45",cloud:"#FFFFFF",cloudyBody:"#F6FAFD",cloudyShade:"#CFDFEC",cloudyLine:"#A3BCD0",cheek:"#FF9FAE",gameCloud:"#FFFFFF",gameEdge:"#3A7F8B",shadow:"15,70,84",
    skyTop:"#DDF2F2",skyBottom:"#F2FAF9",activeA:"#DDF3F3",activeB:"#CBEBEC",chipBg:"#D8F0F0",chipInk:"#0F5C6B",glow:"rgba(15,70,84,.18)",tile1:"#D5F0F2",tile2:"#FFE6D6",tile3:"#DFF3D8",tile4:"#FFE6EC"},
  dark: {sky1:"#12323C",sky2:"#173E4A",paper:"rgba(27,74,87,.96)",paperSolid:"#1B4A57",ink:"#F1FAF7",muted:"#C2DCDF",accent:"#7CC5CC",accentText:"#B4E8EA",btnA:"#FFD9B5",btnB:"#FFC795",btnText:"#12323B",line:"#2F6675",edge:"#7CC5CC",sun:"#FFC870",sunGlow:"#FFE0AE",hillFar:"#1D4C59",hill1:"#235664",hill2:"#2B6270",tree1:"#5F9E86",tree2:"#3F7F6C",trunk:"#5C4238",cloud:"#2B6270",cloudyBody:"#F6FAFD",cloudyShade:"#CFDFEC",cloudyLine:"#A3BCD0",cheek:"#FF9FAE",gameCloud:"#6FA6B0",gameEdge:"#CFE6E8",shadow:"3,18,24",
    skyTop:"#1F5361",skyBottom:"#12323C",activeA:"#2B6270",activeB:"#255968",chipBg:"#255968",chipInk:"#E3F6F6",glow:"rgba(3,18,24,.4)",tile1:"#255968",tile2:"#5A4A48",tile3:"#2F5F54",tile4:"#5A4654"},
};
const ISLANDS_FACE = "#24304F";
/** The islands' sky, with the same names as Buddy's: globals.css draws both looks with the same rules. */
export const ISLANDS_SKY: Record<Mode, Record<string, string>> = {
  light: {onSky:"#123F4A",bSky1:"#93D7DE",bSky2:"#B9E7E6",bSky3:"#DDF3EC",bHaze:"#A9DFE4",bGlow:"#FFF1D6",bWarm:"#FFE6D8",bRose:"#FFF1E6"},
  dark: {onSky:"#F1FAF7",bSky1:"#173F55",bSky2:"#23586A",bSky3:"#3B6470",bHaze:"#1F4E63",bGlow:"#8A6A5C",bWarm:"#2C3A40",bRose:"#1B3E48"},
};
/** The small pictures (components/Pics.tsx): pictures of things, the same in every scheme. */
const PIC_COLOURS = {
  leaf1:"#A9E58A",leaf2:"#55B454",leaf3:"#2F8A48",blue1:"#9FE6FF",blue2:"#45B4F7",blue3:"#2A7BDB",gold1:"#FFF2AE",gold2:"#FFCF45",gold3:"#F19C22",
  violet1:"#CFC3FF",violet2:"#8F79F6",violet3:"#5F45D2",pink1:"#FFD0DF",pink2:"#FF8DB1",pink3:"#E2547F",skin1:"#FFE6CF",skin2:"#FFC898",skin3:"#F0A06C",
  grass1:"#C9EFB4",grass2:"#8FD08C",grass3:"#4F9F78",pine1:"#D4F6E3",pine2:"#93DBBF",pine3:"#4FA694",bloom1:"#FFDCE6",bloom2:"#F7A8BD",bloom3:"#CF7190",roof1:"#FFD0BD",roof2:"#F79A80",roof3:"#D3654F",
  soil1:"#F6CDB7",soil2:"#D99A86",soil3:"#A9697A",bark1:"#E0B594",bark2:"#B98263",bark3:"#8B5A45",milk1:"#FFFFFF",milk2:"#F4F1EE",milk3:"#D6CFD2",
  paper1:"#FFFFFF",paper2:"#F0EEFA",paper3:"#CFCBE8",dark:"#2A2350",
};

/** The soft schemes' dark sets: Sky's and Mint's. */
const SOFT_DARK = { sky_soft: "sky", valley_soft: "mint" } as const;
/** The two soft schemes (B137). They have the sky scene, the glass panel and the white Cloudy's floor (globals.css). */
export const SOFT_SCHEMES = ["sky_soft", "valley_soft"] as const;

/**
 * Cloudy's body is always light, so his face always uses the scheme's dark text colour, also in dark mode (spec 2.1:
 * never `ink`, which is light in dark mode). Night's is its own (the demo's line after PALETTES-END).
 */
const NIGHT_FACE = "#2A2F5C";
type OldScheme = keyof typeof P;
const isSoft = (s: Scheme): s is (typeof SOFT_SCHEMES)[number] => (SOFT_SCHEMES as readonly string[]).includes(s);
const faceOf = (s: Scheme) => (s === "night" ? NIGHT_FACE : s === "islands" ? ISLANDS_FACE : s === "buddy" ? BUDDY_FACE : isSoft(s) ? SOFT[s].ink : P[s as Exclude<OldScheme, "night">].light.ink);

/**
 * B137: the newer tokens for a 19 Nov set, from its own colours, so the older schemes keep their look: the page
 * gradient is its two sky colours, the menu pill and chip its pale accent and hill washes, the glow its shadow.
 */
function filled(t: BaseTokens & Partial<Tokens>, face: string): Tokens {
  const accentSoft = mix(t.accent, t.paperSolid, 0.2);
  const tint = mix(t.hill1, t.paperSolid, 0.4);
  return {
    skyTop: t.sky1, skyBottom: t.sky2, activeA: accentSoft, activeB: accentSoft, chipBg: tint, chipInk: t.accentText,
    glow: `rgba(${t.shadow},.2)`, tile1: tint, tile2: mix(t.hill2, t.paperSolid, 0.28), tile3: mix(t.sunGlow, t.paperSolid, 0.35), tile4: accentSoft,
    ...SPARKS, ...t, cloudyFace: face,
  };
}

/** Every set: `PALETTES[scheme][mode]`. Night's light set is its dark set (Night has no light version). */
export const PALETTES = Object.fromEntries(
  SCHEMES.map((s) => {
    if (s === "islands") return [s, { light: filled(ISLANDS.light, ISLANDS_FACE), dark: filled(ISLANDS.dark, ISLANDS_FACE) }];
    if (s === "buddy") return [s, { light: filled(BUDDY.light, BUDDY_FACE), dark: filled(BUDDY.dark, BUDDY_FACE) }];
    if (isSoft(s)) return [s, { light: filled(SOFT[s], faceOf(s)), dark: filled(P[SOFT_DARK[s]].dark, faceOf(SOFT_DARK[s])) }];
    const src = P[s] as { light?: BaseTokens; dark: BaseTokens };
    const dark = filled(src.dark, faceOf(s));
    const light = src.light ? filled(src.light, faceOf(s)) : dark;
    return [s, { light, dark }];
  }),
) as Record<Scheme, Record<Mode, Tokens>>;

/** The 11 sets (spec 2.1): every scheme in each mode it has. */
export const SETS: [Scheme, Mode][] = SCHEMES.flatMap((s) => (s === "night" ? [[s, "dark"] as [Scheme, Mode]] : MODES.map((m) => [s, m] as [Scheme, Mode])));

/** The mode a scheme is shown in (Night is always dark). */
export const modeFor = (scheme: Scheme, mode: Mode): Mode => (scheme === "night" ? "dark" : mode);

// ---------------------------------------------------------------- derived surfaces
// A few pale tints of the scheme for chips, badges and soft panels. Each is a mix of a scheme token into
// `paperSolid`, worked out here so the contrast test can measure the text on it.

// Function declarations (hoisted): PALETTES above uses `mix` when the module loads (B137).
function hex(h: string) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function toHex(c: number[]) {
  return `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}
/** `share` of colour `a` mixed into colour `b` (both "#RRGGBB"). */
export function mix(a: string, b: string, share: number) {
  const [x, y] = [hex(a), hex(b)];
  return toHex(x.map((v, i) => v * share + y[i] * (1 - share)));
}

/** WCAG relative luminance and contrast ratio of "#RRGGBB" colours (the contrast tests use these too). */
export const lum = (h: string) => {
  const [r, g, b] = hex(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

export const DERIVED_NAMES = ["tint", "tint2", "accentSoft", "sunSoft", "cloudyWarm"] as const;
export type DerivedName = (typeof DERIVED_NAMES)[number];
export function derived(t: Tokens): Record<DerivedName, string> {
  const dark = lum(t.paperSolid) < 0.2;
  return {
    /** A pale wash of the near hill: soft chips, hover of a second button. */
    tint: mix(t.hill1, t.paperSolid, 0.4),
    /** A pale wash of the far hill: a second chip tone. */
    tint2: mix(t.hill2, t.paperSolid, 0.28), // 0.32 left accent text at 4.47:1 in Warm Hills light (axe, 19 Nov)
    /** A pale wash of the accent, behind accent text (menu, soft buttons, chosen rows). */
    accentSoft: mix(t.accent, t.paperSolid, 0.2),
    /** A pale wash of the sun: notes, highlights. */
    sunSoft: mix(t.sunGlow, t.paperSolid, dark ? 0.14 : 0.35),
    /** The warm light from below on Cloudy (B173). */
    cloudyWarm: mix(t.sunGlow, t.cloudyBody, 0.6),
  };
}

/**
 * Cloudy's forms (spec 2.1, the 15 Nov `tones()`): [body, shade]. Cloud = cloudyBody with cloudyShade; bunny =
 * cloudyBody with an accent shade; cat = hill1; fox = accent; tiger = accentText; bear = hill2. The animal colours are
 * mixed into his light body, so his face (`cloudyFace`, dark) stays clear on every form (contrast test).
 */
export const CLOUDY_TONE_FORMS = ["cloud", "bunny", "cat", "fox", "tiger", "bear"] as const;
export function cloudyTones(t: Tokens): Record<string, string> {
  const into = (c: string, s: number) => mix(c, t.cloudyBody, s);
  const tones: Record<(typeof CLOUDY_TONE_FORMS)[number], [string, string]> = {
    cloud: [t.cloudyBody, t.cloudyShade],
    bunny: [t.cloudyBody, into(t.accent, 0.35)],
    cat: [into(t.hill1, 0.45), into(t.hill1, 0.75)],
    fox: [into(t.accent, 0.5), into(t.accent, 0.85)],
    tiger: [into(t.accentText, 0.3), into(t.accentText, 0.62)],
    bear: [into(t.hill2, 0.4), into(t.hill2, 0.72)],
  };
  return Object.fromEntries(Object.entries(tones).flatMap(([f, [b, s]]) => [[`cl-${f}`, b], [`cl-${f}-s`, s]]));
}

/** Every token of one set, with the derived ones. */
export const tokensOf = (scheme: Scheme, mode: Mode) => {
  const t = PALETTES[scheme][modeFor(scheme, mode)];
  return { ...t, ...derived(t), ...cloudyTones(t) };
};

/** The surfaces game items sit on: cards and targets (`paperSolid`) and the `surface-2` wells (`sky1`). */
export const TASK_SURFACES = ["paperSolid", "sky1"] as const;
/** Does a task colour need its 2 px ring in this set? Yes when one of its looks is below 3:1 on a game surface. */
export const taskRingOn = (name: string, scheme: Scheme, mode: Mode) => {
  const t = tokensOf(scheme, mode);
  return TASK_COLOURS[name].some((look) => TASK_SURFACES.some((s) => Math.max(...look.map((c) => contrast(c, t[s]))) < 3));
};
/** `--ring-<name>` of every task colour in one set: the set's `ink` where a ring is needed, else transparent. */
export const ringsOf = (scheme: Scheme, mode: Mode) =>
  Object.fromEntries(Object.keys(TASK_COLOURS).map((n) => [`ring-${n}`, taskRingOn(n, scheme, mode) ? tokensOf(scheme, mode).ink : "transparent"]));

/** The light shine on Cloudy, buttons and drops. Not a scheme colour: a highlight, the same in every set. */
const SHINE = "255,255,255";

const block = (sel: string, vars: Record<string, string>) => `${sel}{${Object.entries(vars).map(([k, v]) => `--${k}:${v};`).join("")}}`;

/** The CSS of every set, for one `<style>` in the root layout. The default scheme's light block is also `:root`. */
export const THEME_CSS = [
  block(":root", { shine: SHINE, "cvi-screen": VISION_COLOURS.screen, ...Object.fromEntries(Object.entries(PIC_COLOURS).map(([k, v]) => [`pic-${k}`, v])) }),
  ...MODES.flatMap((m) => [block(`[data-scheme="buddy"][data-mode="${m}"]`, BUDDY_SKY[m]), block(`[data-scheme="islands"][data-mode="${m}"]`, ISLANDS_SKY[m])]),
  ...SCHEMES.flatMap((s) =>
    MODES.map((m) => block(`${s === DEFAULT_SCHEME && m === "light" ? ":root," : ""}[data-scheme="${s}"][data-mode="${m}"]`, { ...tokensOf(s, m), ...ringsOf(s, m), stars: modeFor(s, m) === "dark" ? "1" : "0" })),
  ),
  // Vision mode (CVI): the child's one strong colour around every target (globals.css `[data-cvi]`).
  ...(["yellow", "red", "green", "blue"] as const).map((c) => block(`[data-cvi${c === "yellow" ? "" : `="${c}"`}]`, { "fk-cvi": VISION_COLOURS[c] })),
].join("\n");

/** The browser bar colour (layout.tsx `themeColor`): the default scheme's sky (Cloud Islands'). */
export const THEME_COLOR = ISLANDS_SKY.light.bSky1;

/** The round swatch of a scheme in the settings: its near hill into its accent (demo `swatchBg`). */
export const swatch = (s: Scheme) => {
  const t = PALETTES[s][s === "night" ? "dark" : "light"];
  return `linear-gradient(135deg, ${t.hill1} 0%, ${t.accent} 100%)`;
};
/** The accent of a scheme (the child's colour clouds are drawn in it). */
export const accentOf = (s: Scheme) => PALETTES[s][s === "night" ? "dark" : "light"].accent;
