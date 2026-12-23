import { useId, type CSSProperties } from "react";

// Cloudy as a soft round cloud (B173, option F "Buddy"): every puff is a ball with its light at the top left, one big
// light belly lies over them (so no seam crosses the face), then one shade and one warm light for the whole body.
// Every colour is a token of the scheme (lib/theme.ts): --cloudyBody, --cloudyShade, --cloudyLine (his deepest shade),
// --cloudyWarm (the light from below), --cheek, --cloudyFace. No image files.

type Ball = readonly [x: number, y: number, r: number];
const PUFFS: Ball[] = [[140, 136, 84], [140, 72, 58], [197, 94, 48], [84, 96, 48], [56, 148, 46], [225, 148, 46], [92, 182, 45], [189, 183, 46], [140, 192, 44]];
const COLOURS = { lit: "rgb(var(--shine))", body: "var(--cloudyBody)", shade: "var(--cloudyShade)", deep: "var(--cloudyLine)", warm: "var(--cloudyWarm)", cheek: "var(--cheek)" };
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

/** `tint`: the colour a child bought in the shop, in place of his shade. */
export function CloudySoft({ face = "calm", wave, shadow = true, tint, width, height, className = "", style }: { face?: SoftFace; wave?: boolean; shadow?: boolean; tint?: string; width?: number; height?: number; className?: string; style?: CSSProperties }) {
  const { id, url } = useIds();
  const glad = face === "glad";
  const arm = (x: number, y: number, turn: number, name?: string) => (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <ellipse className={name} rx="13" ry="21" fill={url("puff")} />
    </g>
  );
  const line = { fill: "none", stroke: FACE, strokeWidth: 7, strokeLinecap: "round" } as const;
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
        <radialGradient id={id("warm")} gradientUnits="userSpaceOnUse" cx="212" cy="218" r="84">
          <Stops list={[[0, "warm", 0.85], [1, "warm", 0]]} />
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
      </defs>
      {shadow && <ellipse cx="141" cy="237" rx="104" ry="14" fill={url("floor")} />}
      <ellipse cx="112" cy="227" rx="20" ry="13" fill={url("puff")} />
      <ellipse cx="172" cy="227" rx="20" ry="13" fill={url("puff")} />
      {glad && arm(24, 112, -34)}
      {(wave || glad) && arm(258, 112, 34, "fk-soft-arm")}
      {balls(PUFFS, url("puff"))}
      <g clipPath={url("all")}>
        <ellipse cx="140" cy="146" rx="112" ry="82" fill={url("belly")} />
        {["shade", "warm", "light"].map((k) => (
          <rect key={k} width="282" height="258" fill={url(k)} />
        ))}
      </g>
      {!glad && arm(30, 176, 28)}
      {!(wave || glad) && arm(252, 176, -28)}
      <g transform={`translate(141 148) scale(1.2) ${face === "curious" ? "rotate(-6)" : ""} translate(-141 -151)`}>
        <ellipse cx="82" cy="163" rx="20" ry="14" fill={url("cheek")} />
        <ellipse cx="200" cy="163" rx="20" ry="14" fill={url("cheek")} />
        {eye(109, true)}
        {eye(173, false)}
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
    </svg>
  );
}

/** Small fluffy clouds without a face, in Cloudy's colours. */
const BANKS: Record<"wide" | "low", { box: string; all: Ball[] }> = {
  wide: { box: "0 0 260 96", all: [[36, 66, 30], [82, 50, 40], [222, 70, 26], [184, 54, 36], [134, 58, 44]] },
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
