import type { CSSProperties, ReactNode } from "react";
import type { Hands } from "./CloudySoft";

// What Cloudy can do (B240). An act is a movement of his whole body and his hands (globals.css "Cloudy's moves", by
// `data-act` on a parent), and for some acts a few things round him, drawn here in his own coordinates (CloudySoft:
// 0 0 282 258, his feet at 240): the same in a page (`Mascot`) and inside an island's drawing.

export const CLOUDY_ACTS = [
  "idle", "hop", "cheer", "dance", "spin", "wave", "think", "peek", "point", "sleep",
  "clap", "yes", "hide", "stretch", "rain", "bloom", "rainbow", "juggle", "bubbles",
] as const;
export type CloudyAct = (typeof CLOUDY_ACTS)[number];

/** Where his hands go; without one they follow his face (up when he is glad). */
export const HANDS_OF: Partial<Record<CloudyAct, Hands>> = {
  hop: "up", cheer: "up", dance: "up", spin: "up", rainbow: "up", juggle: "up", stretch: "up", bloom: "up",
  wave: "wave", think: "chin", peek: "brow", point: "point", clap: "clap", hide: "eyes", rain: "pour", bubbles: "wand", yes: "down", sleep: "down",
};

const move = (x: number, y: number, more = "") => `translate(${x} ${y})${more}`;
const vars = (v: Record<string, string>) => v as CSSProperties;
const TWINKLE = "M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z";
const STAR = "M24 7L29.2 18.3L41.5 19.7L32.4 28.1L34.9 40.3L24 34.2L13.1 40.3L15.6 28.1L6.5 19.7L18.8 18.3Z";
const SPARKS = ["var(--spark1)", "var(--spark2)", "var(--spark3)"];

/** A cheer's stars fly out from his middle to these places and come again with each jump. */
const BURST = [[-182, -138], [182, -151], [-220, 19], [220, 6], [-94, -227], [101, -233]] as const;
const burst = (
  <g key="burst" transform={move(141, 124)}>
    {BURST.map(([x, y], i) => (
      <g key={i} className="fk-act-burst" style={vars({ "--tx": `${x}px`, "--ty": `${y}px` })}>
        <path d={TWINKLE} transform={`scale(${i % 2 ? 1.35 : 1.9}) translate(-12 -12)`} fill={SPARKS[i % 3]} />
      </g>
    ))}
  </g>
);

const claps = (
  <g key="claps">
    {([[-14, 128, 0], [272, 122, 1], [8, 52, 2], [252, 46, 0]] as const).map(([x, y, c], i) => (
      <g key={i} transform={move(x, y)}>
        <path className="fk-act-tick" d={TWINKLE} fill={SPARKS[c]} />
      </g>
    ))}
  </g>
);

const heart = (
  <g key="heart" transform={move(250, 44)}>
    <path className="fk-act-heart" d="M0 24C-22 8 -26 -4 -20 -12C-14 -20 -4 -18 0 -9C4 -18 14 -20 20 -12C26 -4 22 8 0 24Z" fill="var(--pic-pink2)" stroke="var(--pic-pink2)" strokeWidth="4" strokeLinejoin="round" />
  </g>
);

const NOTES = [[-6, 78, -24, 0, 1], [292, 66, 26, 0.4, 0], [16, 38, -10, 0.8, 2], [268, 28, 14, 1.2, 1]] as const;
const notes = (
  <g key="notes">
    {NOTES.map(([x, y, side, delay, c], i) => (
      <g key={i} transform={move(x, y)}>
        <g className="fk-act-note" style={vars({ "--tx": `${side}px`, animationDelay: `${delay}s` })} fill="none" stroke={SPARKS[c]} strokeWidth="5" strokeLinecap="round">
          <ellipse rx="9" ry="7" transform="rotate(-20)" fill={SPARKS[c]} stroke="none" />
          <path d="M7 -3V-34C9 -26 19 -25 18 -14" />
        </g>
      </g>
    ))}
  </g>
);

/** Half circles that turn in over his head from the left, and out to the right (the lower half is cut off). */
const BANDS = ["var(--pic-pink2)", "var(--pic-gold2)", "var(--pic-leaf1)", "var(--pic-blue1)", "var(--pic-violet1)"];
const rainbow = (
  <g key="rainbow" transform="translate(141 240) scale(1 1.42)">
    <svg x="-300" y="-300" width="600" height="300" viewBox="-300 -300 600 300" overflow="hidden">
      <g className="fk-act-bow" fill="none" strokeWidth="11.5">
        {BANDS.map((c, i) => (
          <path key={c} d={`M${-186 + i * 11} 0A${186 - i * 11} ${186 - i * 11} 0 0 1 ${186 - i * 11} 0`} stroke={c} />
        ))}
      </g>
    </svg>
  </g>
);

const DROPS = [[246, 0.5], [270, 0.68], [294, 0.56], [318, 0.74], [258, 0.86], [306, 0.92]] as const;
const drops = (
  <g key="drops">
    {DROPS.map(([x, delay], i) => (
      <g key={i} transform={move(x, 0)}>
        <path className="fk-act-drop" style={{ animationDelay: `${delay}s` }} d="M0 -13C5 -4 9 0 9 5A9 9 0 0 1 -9 5C-9 0 -5 -4 0 -13Z" fill={i % 2 ? "var(--pic-blue1)" : "var(--pic-blue2)"} />
      </g>
    ))}
  </g>
);
const flower = (
  <g key="flower" transform={move(286, 248)}>
    <g className="fk-act-flower">
      <path d="M0 0C-3 -22 3 -44 0 -64" fill="none" stroke="var(--pic-pine3)" strokeWidth="7" strokeLinecap="round" />
      <path d="M-1 -16C-20 -14 -28 -26 -28 -36C-14 -38 -2 -30 -1 -16ZM1 -24C18 -22 26 -34 26 -44C12 -46 2 -38 1 -24Z" fill="var(--pic-pine2)" />
      <g transform={move(0, -76)}>
        <g className="fk-act-petals">
          {[0, 72, 144, 216, 288].map((turn) => (
            <circle key={turn} cy="-17" r="14" transform={`rotate(${turn})`} fill={turn % 144 ? "var(--pic-bloom2)" : "var(--pic-pink1)"} />
          ))}
          <circle r="11" fill="var(--pic-gold2)" />
        </g>
      </g>
    </g>
  </g>
);

const juggled = (
  <g key="juggled" transform="translate(141 104) scale(1 0.86)">
    <g className="fk-act-ring">
      {SPARKS.map((c, i) => (
        <path key={c} d={STAR} transform={`rotate(${i * 120}) translate(0 -168) scale(1.05) translate(-24 -24)`} fill={c} stroke={c} strokeWidth="6" strokeLinejoin="round" />
      ))}
    </g>
  </g>
);

const BUBBLES = [[78, -128, 15, 0.4], [128, -66, 11, 0.62], [104, -188, 20, 0.84], [40, -210, 13, 1], [150, -146, 16, 1.2], [70, -60, 8, 0.5], [176, -92, 9, 1.05]] as const;
const bubbles = (
  <g key="bubbles">
    <g transform={move(184, 172)} fill="none" stroke="var(--pic-pink2)" strokeWidth="5" strokeLinecap="round">
      <circle r="14" />
      <path d="M4 14L11 36" />
    </g>
    <g transform={move(186, 170)}>
      {BUBBLES.map(([x, y, r, delay], i) => (
        <g key={i} className="fk-act-bubble" style={vars({ "--tx": `${x}px`, "--ty": `${y}px`, animationDelay: `${delay}s` })}>
          <circle r={r} fill={i % 2 ? "var(--pic-violet1)" : "var(--pic-blue1)"} fillOpacity="0.42" stroke={i % 2 ? "var(--pic-violet2)" : "var(--pic-blue2)"} strokeOpacity="0.7" strokeWidth="2" />
          <ellipse cx={-r * 0.38} cy={-r * 0.42} rx={r * 0.26} ry={r * 0.18} transform={`rotate(-38 ${-r * 0.38} ${-r * 0.42})`} fill="rgb(var(--shine))" />
        </g>
      ))}
    </g>
  </g>
);

const thought = (
  <g key="thought" className="fk-act-thought">
    <g fill="var(--paperSolid)" stroke="var(--line)" strokeWidth="2">
      <circle cx="240" cy="44" r="6" />
      <circle cx="257" cy="22" r="9.5" />
    </g>
    <path d="M286 6C268 8 258 -8 268 -20C264 -38 284 -48 296 -40C306 -54 330 -52 336 -38C354 -40 364 -22 354 -10C356 4 340 12 330 6C318 14 298 14 286 6Z" fill="var(--paperSolid)" stroke="var(--line)" strokeWidth="2.5" />
    {[288, 311, 334].map((x, i) => (
      <circle key={x} className="fk-act-dot" style={{ animationDelay: `${i * 0.2}s` }} cx={x} cy="-18" r="6.5" fill="var(--accent)" />
    ))}
  </g>
);

const zzz = (
  <g key="zzz" transform={move(240, 34)}>
    {([[0, 0, 0.9], [24, -28, 1.15], [54, -60, 1.45]] as const).map(([x, y, s], i) => (
      // `still`: without movement the three stand one above the other.
      <g key={i} className="fk-act-z" style={vars({ "--still": `translate(${x}px, ${y}px) scale(${s})`, animationDelay: `${i * 1.2}s` })}>
        <path d="M-7 -8H7L-7 8H7" fill="none" stroke="var(--muted)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ))}
  </g>
);

const BACK: Partial<Record<CloudyAct, ReactNode>> = { rainbow, juggle: juggled };
/** `rain` and `bloom` share the flower, so it stays where it grew. */
const FRONT: Partial<Record<CloudyAct, ReactNode>> = { cheer: burst, clap: claps, yes: heart, dance: notes, rain: [flower, drops], bloom: [flower], bubbles, think: thought, sleep: zzz };

/** What belongs to an act, behind Cloudy (`back`) or in front of him. As big as his own drawing beside it. */
export function ActLayer({ act, back, width = "100%", height = "100%" }: { act: CloudyAct; back?: boolean; width?: number | string; height?: number | string }) {
  const things = (back ? BACK : FRONT)[act];
  return things ? (
    <svg viewBox="0 0 282 258" width={width} height={height} className="fk-acts" aria-hidden>
      {things}
    </svg>
  ) : null;
}
