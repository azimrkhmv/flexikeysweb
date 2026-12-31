import { useId, type CSSProperties, type ReactNode } from "react";
import { WINTER_HAT } from "@/content/pictureColors";

// Cloudy as a soft round cloud (B173, option F "Buddy"): every puff is a ball with its light at the top left, one big
// light belly lies over them (so no seam crosses the face), then one shade for the whole body.
// Every colour is a token of the scheme (lib/theme.ts): --cloudyBody, --cloudyShade, --cloudyLine (his deepest shade),
// --cheek, --cloudyFace; as an animal --cl-<form> and --cl-<form>-s. No image files.

export const CLOUDY_FORMS = ["cloud", "bunny", "cat", "fox", "bear", "tiger"] as const;
export type CloudyForm = (typeof CLOUDY_FORMS)[number];

type Ball = readonly [x: number, y: number, r: number];
const PUFFS: Ball[] = [[140, 136, 84], [140, 72, 58], [197, 94, 48], [84, 96, 48], [56, 148, 46], [225, 148, 46], [92, 182, 45], [189, 183, 46], [140, 192, 44]];
const COLOURS = { lit: "rgb(var(--shine))", body: "var(--cloudyBody)", shade: "var(--cloudyShade)", deep: "var(--cloudyLine)", cheek: "var(--cheek)" };
type Colour = keyof typeof COLOURS;
const FACE = "var(--cloudyFace)";

const balls = (all: readonly Ball[], fill?: string) => all.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />);
const Stops = ({ list, tint }: { list: [at: number, colour: Colour, opacity?: number][]; tint?: string }) =>
  list.map(([at, colour, opacity = 1]) => <stop key={at} offset={at} stopColor={colour === "shade" && tint ? tint : COLOURS[colour]} stopOpacity={opacity} />);
/** Ids of this drawing's own gradients: several Cloudys on one page never share one. */
const useIds = () => {
  const id = `s${useId().replace(/[^\w-]/g, "")}`;
  return { id: (k: string) => `${id}-${k}`, url: (k: string) => `url(#${id}-${k})` };
};

export type SoftFace = "calm" | "glad" | "wow" | "wink" | "sleepy" | "thinking" | "curious";

type Hand = readonly [x: number, y: number, turn: number, size?: number];
type Pair = readonly [left: Hand, right: Hand];
/** Where his two hands are in each pose. They glide from pose to pose (`.fk-hand` in globals.css). */
const HANDS = {
  down: [[30, 176, 28], [252, 176, -28]],
  up: [[24, 112, -34], [258, 112, 34]],
  wave: [[30, 176, 28], [258, 112, 34]],
  chin: [[30, 176, 28], [186, 206, -68]],
  brow: [[30, 176, 28], [210, 100, 76]],
  point: [[30, 176, 28], [274, 134, 68, 1.2]],
  eyes: [[100, 134, 16, 1.6], [182, 134, -16, 1.6]],
  clap: [[116, 208, 60], [166, 208, -60]],
  pour: [[24, 112, -34], [262, 158, 62]],
  wand: [[30, 176, 28], [198, 206, -30]],
} satisfies Record<string, Pair>;
export type Hands = keyof typeof HANDS;
/** The same poses with an animal's arms: his body is smaller, so they start lower. */
const PAWS: Record<Hands, Pair> = {
  ...HANDS,
  down: [[84, 204, 24], [198, 204, -24]],
  up: [[52, 178, -52], [230, 178, 52]],
  wave: [[84, 204, 24], [230, 178, 52]],
  chin: [[84, 204, 24], [182, 190, -64]],
  brow: [[84, 204, 24], [214, 92, 74]],
  point: [[84, 204, 24], [238, 178, 74, 1.1]],
  pour: [[52, 178, -52], [226, 192, 70]],
  wand: [[84, 204, 24], [196, 198, -34]],
};

/**
 * `tint`: the colour a child bought in the shop, in place of his shade. `form`: the animal he has turned into, drawn
 * in the same soft way (`AnimalBody` and `AnimalHead` below) with the same face, so he is always the same Cloudy. `hands`: without them
 * they are up when he is glad. `bare`: no winter hat, because he wears one from the shop.
 */
export function CloudySoft({ face = "calm", form = "cloud", hands, shadow = true, bare, tint, width, height, className = "", style }: { face?: SoftFace; form?: CloudyForm; hands?: Hands; shadow?: boolean; bare?: boolean; tint?: string; width?: number | string; height?: number | string; className?: string; style?: CSSProperties }) {
  const { id, url } = useIds();
  const glad = face === "glad";
  const cloud = form === "cloud";
  const pair: Pair = (cloud ? HANDS : PAWS)[hands ?? (glad ? "up" : "down")];
  const line = { fill: "none", stroke: FACE, strokeWidth: 7, strokeLinecap: "round" } as const;
  const [down, wide = 1] = cloud ? [0] : MOUTH[face];
  const eye = (x: number, left: boolean) => {
    if (glad || (face === "wink" && left)) return <path key={x} d={`M${x - 13} 141 Q${x} 121 ${x + 13} 141`} {...line} />;
    if (face === "sleepy") return <path key={x} d={`M${x - 13} 136 Q${x} 149 ${x + 13} 136`} {...line} />;
    const big = face === "wow" || face === "curious";
    return (
      <g key={x} transform={`translate(${x} ${face === "thinking" ? 131 : big ? 134 : 136})`}>
        <ellipse rx={big ? 13.5 : 12.5} ry={big ? 17.5 : 16} fill={FACE} />
        <ellipse cy="7" rx="8" ry="7" fill={COLOURS.deep} opacity="0.55" />
        <circle cx="4.5" cy={face === "thinking" ? -9 : -6} r="5" fill={COLOURS.lit} />
        <circle cx="-5" cy="6" r="2.4" fill={COLOURS.lit} />
      </g>
    );
  };
  return (
    <svg viewBox="0 0 282 258" width={width} height={height} className={`fk-soft-cloudy ${className}`} style={style} data-face={face} aria-hidden>
      <defs>
        <radialGradient id={id("puff")} cx=".5" cy=".5" r=".62" fx=".34" fy=".24">
          <Stops tint={tint} list={[[0, "lit"], [0.42, "body"], [0.78, "shade"], [1, "deep"]]} />
        </radialGradient>
        <radialGradient id={id("belly")} cx=".46" cy=".44" r=".54">
          <Stops list={[[0, "lit"], [0.62, "body"], [0.8, "body", 0.85], [1, "body", 0]]} />
        </radialGradient>
        <radialGradient id={id("shade")} gradientUnits="userSpaceOnUse" cx="112" cy="84" r="176">
          <Stops tint={tint} list={[[0.5, "shade", 0], [0.8, "shade", 0.6], [1, "deep", 0.75]]} />
        </radialGradient>
        <radialGradient id={id("light")} gradientUnits="userSpaceOnUse" cx="112" cy="46" r="60">
          <Stops list={[[0, "lit", 0.95], [1, "lit", 0]]} />
        </radialGradient>
        <radialGradient id={id("cheek")}>
          <Stops list={[[0, "cheek", 0.95], [0.45, "cheek", 0.7], [1, "cheek", 0]]} />
        </radialGradient>
        <radialGradient id={id("floor")}>
          <Stops list={[[0, "deep", 0.6], [0.6, "deep", 0.28], [1, "deep", 0]]} />
        </radialGradient>
        <clipPath id={id("all")}>{balls(PUFFS)}</clipPath>
        {form !== "cloud" && <AnimalFills form={form} id={id} />}
      </defs>
      {shadow && <ellipse cx="141" cy="237" rx="104" ry="14" fill={url("floor")} />}
      {/* As big as the cloud: an animal's head is narrower, so all but the long-eared bunny are drawn a little larger. */}
      <g transform={cloud || form === "bunny" ? undefined : "translate(141 248) scale(1.12) translate(-141 -248)"}>
      {!cloud ? (
        <AnimalBody form={form} url={url} />
      ) : (
        <>
          <ellipse className="fk-soft-foot" cx="112" cy="227" rx="20" ry="13" fill={url("puff")} />
          <ellipse className="fk-soft-foot" cx="172" cy="227" rx="20" ry="13" fill={url("puff")} />
          {balls(PUFFS, url("puff"))}
          <g clipPath={url("all")}>
            <ellipse cx="140" cy="146" rx="112" ry="82" fill={url("belly")} />
            {["shade", "light"].map((k) => (
              <rect key={k} width="282" height="258" fill={url(k)} />
            ))}
          </g>
        </>
      )}
      {/* A curious animal leans his head (globals.css). The face never turns alone: then his eyes stand crooked (B249). */}
      <g className={cloud ? undefined : "fk-him-head"}>
        {!cloud && <AnimalHead form={form} url={url} />}
        {!bare && <WinterHat form={form} id={id} url={url} />}
        <g transform={`translate(141 ${cloud ? 148 : ANIMAL_FACE[form]}) scale(${cloud ? 1.2 : 1.08}) translate(-141 -151)`}>
          <ellipse cx="82" cy="163" rx="20" ry="14" fill={url("cheek")} />
          <ellipse cx="200" cy="163" rx="20" ry="14" fill={url("cheek")} />
          <g className={face === "glad" || face === "sleepy" || face === "wink" ? undefined : "fk-him-eyes"}>
            {eye(109, true)}
            {eye(173, false)}
          </g>
          <g transform={cloud ? undefined : `translate(141 ${155 + down}) scale(${wide}) translate(-141 -155)`}>
            {glad ? (
              <>
                <path d="M120 155 Q141 161 162 155 Q161 185 141 185 Q121 185 120 155Z" fill={FACE} stroke={FACE} strokeWidth="4" strokeLinejoin="round" />
                <path d="M127 177 Q141 163 155 177 Q150 185 141 185 Q132 185 127 177Z" fill={COLOURS.cheek} />
              </>
            ) : face === "wow" || face === "curious" ? (
              <ellipse cx="141" cy="166" rx="6" ry="7" fill={FACE} />
            ) : face === "sleepy" ? (
              <path d="M133 164 Q141 169 149 164" {...line} strokeWidth={5} />
            ) : face === "thinking" ? (
              <path d="M132 167 Q142 162 151 165" {...line} strokeWidth={5.5} />
            ) : (
              <path d="M128 161 Q141 174 154 161" {...line} strokeWidth={6} />
            )}
          </g>
        </g>
      </g>
      {pair.map(([x, y, turn, size = 1], i) => (
        <g key={i} className="fk-hand" style={{ transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${size})` }}>
          <g className={`fk-him-arm ${i ? "" : "fk-him-arm-l"}`}>
            <ellipse rx={cloud ? 14.5 : 16.5} ry={cloud ? 22.5 : 26.5} cy="1.5" fill={cloud ? COLOURS.deep : `var(--cl-${form}-s)`} opacity="0.5" />
            <ellipse rx={cloud ? 13 : 15} ry={cloud ? 21 : 25} fill={url(cloud ? "puff" : "coat")} />
          </g>
        </g>
      ))}
      </g>
    </svg>
  );
}

/** His winter hat (B262): every Cloudy has it, and globals.css shows it only while `data-season` is "winter". It sits a
 *  little to the side and its tip falls over. */
function WinterHat({ form, id, url }: { form: CloudyForm; id: (k: string) => string; url: (k: string) => string }) {
  const [x, y, size] = HAT_AT[form];
  return (
    <g className="fk-winter-hat" transform={`translate(${x} ${y}) rotate(9) scale(${size})`}>
      <radialGradient id={id("hat")} cx=".5" cy=".5" r=".7" fx=".3" fy=".3">
        <stop offset="0" stopColor={WINTER_HAT.light} />
        <stop offset=".55" stopColor={WINTER_HAT.red} />
        <stop offset="1" stopColor={WINTER_HAT.dark} />
      </radialGradient>
      <path d="M-46 0C-42 -40 -20 -76 14 -78C44 -80 66 -58 70 -32C72 -20 58 -18 54 -28C50 -40 42 -46 34 -44C42 -30 46 -14 46 0Z" fill={url("hat")} />
      <path d="M34 -44C26 -42 18 -36 14 -28" fill="none" stroke={WINTER_HAT.dark} strokeWidth="4" strokeLinecap="round" opacity=".55" />
      <circle cx="63" cy="-20" r="14" fill={url("puff")} />
      <rect x="-56" y="-14" width="112" height="27" rx="13.5" fill={url("puff")} />
      <rect x="-48" y="-11" width="88" height="11" rx="5.5" fill={COLOURS.lit} opacity=".7" />
    </g>
  );
}
/** The middle of its brim on each head, and its size: between an animal's ears it is smaller. */
const HAT_AT: Record<CloudyForm, readonly [x: number, y: number, size: number]> = {
  cloud: [150, 34, 0.88], bunny: [141, 72, 0.6], cat: [143, 56, 0.72], fox: [143, 58, 0.72], bear: [143, 54, 0.76], tiger: [143, 54, 0.76],
};

type Animals = Exclude<CloudyForm, "cloud">;
/** How low the face sits on each animal. */
const ANIMAL_FACE: Record<Animals, number> = { bunny: 146, cat: 132, fox: 134, bear: 130, tiger: 130 };
/** An animal has a nose, so his mouth starts under it: this much lower than on the cloud, and a wide open one smaller. */
const MOUTH: Record<SoftFace, readonly [down: number, size?: number]> = { calm: [2], wink: [2], sleepy: [4], thinking: [6], wow: [8], curious: [8], glad: [9, 0.84] };
const EAR = "var(--cheek)";
const MILK = "milk";

/** The animal's own coat (light at the top left, as on the cloud) and the white of his muzzle and belly. */
function AnimalFills({ form, id }: { form: Animals; id: (k: string) => string }) {
  const [base, shade] = [`var(--cl-${form})`, `var(--cl-${form}-s)`];
  const coat = [`color-mix(in srgb, ${COLOURS.lit} 72%, ${base})`, base, shade];
  return (
    <>
      <radialGradient id={id("coat")} cx=".5" cy=".5" r=".66" fx=".34" fy=".2">
        {[0, 0.5, 1].map((at, i) => (
          <stop key={at} offset={at} stopColor={coat[i]} />
        ))}
      </radialGradient>
      <radialGradient id={id(MILK)} cx=".5" cy=".5" r=".62" fx=".4" fy=".25">
        <Stops list={[[0, "lit"], [0.6, "body"], [1, "shade"]]} />
      </radialGradient>
    </>
  );
}

/** The same thing on both sides of an animal. */
const both = (one: ReactNode) => (
  <>
    <g>{one}</g>
    <g transform="translate(282 0) scale(-1 1)">{one}</g>
  </>
);
const stripe = { fill: "none", stroke: FACE, strokeWidth: 9, strokeLinecap: "round", opacity: 0.72 } as const;

/**
 * Cloudy as an animal: a big round head on a small round body, soft all over, no outlines and no points (even the
 * cat's and the fox's ears end round). The face and the arms are drawn over it by `CloudySoft`.
 */
function AnimalBody({ form, url }: { form: Animals; url: (k: string) => string }) {
  const coat = url("coat");
  const milk = url(MILK);
  const dark = `var(--cl-${form}-s)`;
  const tail = (d: string, width: number) => <path d={d} fill="none" stroke={dark} strokeWidth={width} strokeLinecap="round" />;
  return (
    <>
      {form === "bunny" && <circle cx="208" cy="206" r="21" fill={milk} />}
      {form === "cat" && tail("M190 222C240 226 252 190 238 160C234 150 240 142 248 142", 19)}
      {form === "bear" && <circle cx="204" cy="208" r="15" fill={coat} />}
      {form === "tiger" && (
        <>
          {tail("M190 222C242 228 256 194 244 164", 21)}
          <path d="M221 211l10 13M236 194l17 5M236 176l17-4" {...stripe} strokeWidth={8} />
        </>
      )}
      {form === "fox" && (
        <>
          <path d="M184 226C218 246 262 218 258 172C256 148 244 138 238 146C226 164 214 172 200 184C188 196 176 216 184 226Z" fill={coat} />
          <path d="M258 172C256 148 244 138 238 146C233 154 228 160 222 166C232 178 246 184 258 180Z" fill={milk} />
        </>
      )}
      <ellipse className="fk-soft-foot" cx="112" cy="234" rx="25" ry="15" fill={coat} />
      <ellipse className="fk-soft-foot" cx="170" cy="234" rx="25" ry="15" fill={coat} />
      <ellipse cx="141" cy="200" rx="58" ry="42" fill={coat} />
      <ellipse cx="141" cy="210" rx="36" ry="30" fill={milk} />
    </>
  );
}
function AnimalHead({ form, url }: { form: Animals; url: (k: string) => string }) {
  const coat = url("coat");
  const milk = url(MILK);
  const y = ANIMAL_FACE[form] - 8; // the middle of the head
  return (
    <>
      {form === "bunny" &&
        both(
          <g transform="rotate(-9 104 70)">
            <ellipse cx="102" cy="40" rx="24" ry="58" fill={coat} />
            <ellipse cx="103" cy="44" rx="12" ry="42" fill={EAR} opacity="0.8" />
          </g>,
        )}
      {form === "cat" &&
        both(
          <>
            <path d="M48 100C38 66 40 34 50 27C62 19 100 38 122 62Z" fill={coat} />
            <path d="M60 84C54 62 54 48 60 44C68 40 86 52 98 64Z" fill={EAR} opacity="0.8" />
          </>,
        )}
      {form === "fox" &&
        both(
          <>
            <path d="M44 106C32 62 36 22 48 14C62 6 104 36 124 66Z" fill={coat} />
            <path d="M58 86C50 58 50 38 57 34C66 30 86 50 98 66Z" fill={milk} />
          </>,
        )}
      {(form === "bear" || form === "tiger") &&
        both(
          <>
            <circle cx="62" cy="62" r="28" fill={coat} />
            <circle cx="64" cy="65" r="15" fill={form === "bear" ? milk : EAR} opacity="0.85" />
          </>,
        )}
      <ellipse cx="141" cy={y} rx="102" ry="78" fill={coat} />
      {form === "fox" && both(<path d={`M42 ${y + 14}C54 ${y + 2} 82 ${y + 8} 100 ${y + 24}C116 ${y + 38} 130 ${y + 34} 141.5 ${y + 32}V${y + 78}C96 ${y + 78} 52 ${y + 54} 42 ${y + 14}Z`} fill={milk} />)}
      {form !== "fox" && <ellipse cx="141" cy={y + 34} rx={form === "cat" || form === "bunny" ? 34 : 42} ry={form === "cat" || form === "bunny" ? 23 : 28} fill={milk} opacity="0.95" />}
      {form === "tiger" && (
        <>
          <path d={`M141 ${y - 72}V${y - 48}M118 ${y - 68}L122 ${y - 50}M164 ${y - 68}L160 ${y - 50}`} {...stripe} />
          {both(<path d={`M46 ${y - 14}L62 ${y - 10}M44 ${y + 10}L58 ${y + 10}`} {...stripe} />)}
        </>
      )}
      {form === "cat" && both(<path d={`M44 ${y + 24}L20 ${y + 18}M46 ${y + 38}L24 ${y + 42}`} {...stripe} strokeWidth={4} opacity={0.45} />)}
      <ellipse cx="141" cy={y + 13} rx={form === "bunny" || form === "cat" ? 7.5 : 10} ry={form === "bunny" || form === "cat" ? 5.5 : 7} fill={form === "bunny" || form === "cat" ? "var(--pic-bloom3)" : FACE} />
    </>
  );
}

/** Small fluffy clouds without a face, in Cloudy's colours. */
const BANKS: Record<"wide" | "low" | "puff", { box: string; all: Ball[] }> = {
  wide: { box: "0 0 260 96", all: [[36, 66, 30], [82, 50, 40], [222, 70, 26], [184, 54, 36], [134, 58, 44]] },
  puff: { box: "0 0 200 126", all: [[38, 84, 34], [162, 82, 35], [74, 52, 42], [126, 48, 46], [100, 84, 40]] },
  low: { box: "0 0 150 80", all: [[112, 56, 24], [30, 52, 28], [74, 44, 36]] },
};
export function Fluff({ kind = "wide", className = "", style }: { kind?: keyof typeof BANKS; className?: string; style?: CSSProperties }) {
  const { id, url } = useIds();
  return (
    <svg viewBox={BANKS[kind].box} className={`block ${className}`} style={style} aria-hidden>
      <radialGradient id={id("puff")} cx=".5" cy=".5" r=".62" fx=".36" fy=".2">
        <Stops list={[[0, "lit"], [0.5, "body"], [0.85, "shade"], [1, "deep"]]} />
      </radialGradient>
      {balls(BANKS[kind].all, url("puff"))}
    </svg>
  );
}
