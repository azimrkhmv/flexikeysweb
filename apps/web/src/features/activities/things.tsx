"use client";

import { Fragment, type ReactNode } from "react";
import { cloudShape, flower, house, pine, tree, useFills } from "@/components/Island";
import { ItemArt } from "@/components/ItemArt";
import { bestGrid, useRoom } from "./room";

// The things games are played with (B241): drawn like the islands, soft and round, light from the top left. Sharp style
// and vision mode give each of them a clear edge (`.fk-line`, globals.css); vision mode leaves the scenery out. Every
// one asks the room (room.tsx) how big it may be.

// ---------------------------------------------------------------- landscape
/**
 * A soft piece of country, as wide and high as given (px). `horizon`: where the meadow begins, from the top (0 to 1):
 * low behind a story, high where things lie all over the meadow.
 */
export function Landscape({ w, h, horizon = 0.62, children }: { w: number; h: number; horizon?: number; children?: ReactNode }) {
  const [f, defs] = useFills();
  const y = h * horizon;
  const s = Math.min(1, h / 330);
  return (
    <div className="fk-land relative overflow-hidden" style={{ width: w, height: h }} aria-hidden>
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="fk-land-art absolute inset-0">
        {defs}
        <circle cx={w * 0.1} cy={y * 0.36} r={34 * s} fill={f("gold")} />
        <g opacity=".95">
          {cloudShape(f, w * 0.27, y * 0.3, 0.62 * s)}
          {cloudShape(f, w * 0.86, y * 0.42, 0.78 * s)}
        </g>
        <ellipse cx={w * 0.2} cy={y + h * 0.3} rx={w * 0.42} ry={h * 0.42} fill="var(--pic-pine1)" />
        <ellipse cx={w * 0.8} cy={y + h * 0.32} rx={w * 0.46} ry={h * 0.42} fill="var(--pic-pine2)" opacity=".75" />
        <g transform={`translate(${w * 0.045} ${y + 10 * s}) scale(${0.95 * s})`}>{tree(f, "grass")}</g>
        <g transform={`translate(${w * 0.12} ${y + 12 * s}) scale(${0.8 * s})`}>{pine(f)}</g>
        <g transform={`translate(${w * 0.955} ${y + 12 * s}) scale(${0.95 * s})`}>{tree(f, "bloom")}</g>
        <path d={`M0 ${y + 6}Q${w * 0.28} ${y - 14 * s} ${w * 0.56} ${y + 6}T${w} ${y}V${h}H0Z`} fill="var(--pic-grass1)" />
        <path d={`M0 ${h}V${y + (h - y) * 0.62}Q${w * 0.4} ${y + (h - y) * 0.3} ${w} ${y + (h - y) * 0.74}V${h}Z`} fill="var(--pic-grass2)" opacity=".38" />
        {horizon > 0.5 && (
          <>
            <g transform={`translate(${w * 0.06} ${h * 0.95}) scale(${0.62 * s})`}>{flower(f, "bloom")}</g>
            <g transform={`translate(${w * 0.94} ${h * 0.97}) scale(${0.7 * s})`}>{flower(f, "gold")}</g>
          </>
        )}
      </svg>
      {children}
    </div>
  );
}

/**
 * A small country as a square picture (it fills its parent). In every place a 5×5 board would cut out something else
 * stands or flies, and the hills differ from left to right, so no two pieces of a puzzle look the same.
 */
export function Garden() {
  const [f, defs] = useFills();
  return (
    <span className="fk-country absolute inset-0 block" aria-hidden>
      <svg viewBox="0 0 200 200" className="fk-land-art absolute inset-0 block size-full">
        {defs}
        <circle cx="113" cy="20" r="13" fill={f("gold")} />
        {cloudShape(f, 74, 36, 0.34)}
        {cloudShape(f, 140, 12, 0.2)}
        <ellipse cx="34" cy="172" rx="92" ry="74" fill="var(--pic-pine1)" />
        <ellipse cx="176" cy="180" rx="96" ry="78" fill="var(--pic-pine2)" opacity=".8" />
        <g transform="translate(19 124) scale(.56)">{pine(f)}</g>
        <g transform="translate(181 124) scale(.5)">{house(f)}</g>
        <path d="M0 138Q52 120 104 134T200 126V200H0Z" fill="var(--pic-grass1)" />
        <path d="M0 200V172Q70 152 200 182V200Z" fill="var(--pic-grass2)" opacity=".5" />
        <g transform="translate(66 164) scale(.4)">{flower(f, "gold")}</g>
        <g transform="translate(101 197) scale(.62)">{flower(f, "bloom")}</g>
        <g transform="translate(66 198) scale(.42)">{flower(f, "roof")}</g>
        <g transform="translate(138 166) scale(.3)">{tree(f, "bloom")}</g>
        <g transform="translate(136 198) scale(.42)">{flower(f, "gold")}</g>
      </svg>
    </span>
  );
}

/** A round bush in front of a half-hidden thing (it fills its box). */
export function Bush() {
  const [f, defs] = useFills(["pine", "grass"]);
  return (
    <svg viewBox="0 0 120 66" preserveAspectRatio="none" className="fk-line block size-full" aria-hidden>
      {defs}
      <path d="M6 66Q4 46 24 46H96Q116 46 114 66Z" fill={f("pine")} />
      <circle cx="26" cy="42" r="24" fill={f("pine")} />
      <circle cx="94" cy="42" r="24" fill={f("pine")} />
      <circle cx="60" cy="33" r="31" fill={f("grass")} />
    </svg>
  );
}

/** What belongs in the sky of a scene; everything else stands on the ground. */
const IN_THE_SKY = /[☀☁☂⛅⛈❄⭐✨🌈🌙🌚🌛🌜🌝🌞🌟🌠🌤🌥🌦🌧🌨🌩🌬🎈🎵🎶🐦🕊🦋🐝🪁💤✈🚁🦅🦉]/u;
/**
 * The pictures of a small scene in a landscape: what flies or shines is in the sky, the rest stands on the meadow, each
 * in its place from left to right. As big as the picture is high; a long row gets smaller, so all of it is seen.
 */
export function SceneArt({ scene, w, h }: { scene: string; w: number; h: number }) {
  const all = [...new Intl.Segmenter().segment(scene.replace(/\s/g, ""))].map((s) => s.segment);
  const n = all.length;
  const size = Math.min(h * 0.5, (w * 0.84) / (n * 1.14));
  const low = h * 0.1;
  const ground = all.some((x) => !IN_THE_SKY.test(x));
  return (
    <Landscape w={w} h={h}>
      {all.map((x, k) => {
        const sky = IN_THE_SKY.test(x);
        const mid = w / 2 + (k - (n - 1) / 2) * size * 1.14;
        // With nothing on the ground, the sky things hang in the middle of the picture.
        const bottom = !sky ? low : ground ? Math.max(low, h - size * 1.14) : h * 0.32;
        return (
          <Fragment key={k}>
            {!sky && <span className="absolute rounded-full" style={{ left: mid - size * 0.42, bottom: low - size * 0.05, width: size * 0.84, height: size * 0.16, background: "rgba(var(--shadow), .16)" }} />}
            <span className="absolute grid place-items-center leading-none" style={{ left: mid - size * 0.6, width: size * 1.2, bottom, fontSize: size }}>
              {x}
            </span>
          </Fragment>
        );
      })}
    </Landscape>
  );
}

// ---------------------------------------------------------------- a picture book
/**
 * A page of a story: an open book, the picture on the left page and the words on the right one, in letters as big as
 * the page allows. On a phone held upright it is one page, the words under the picture. A new page turns over once.
 */
export function StoryBook({ scene, text, page }: { scene: string; text: string; page: number }) {
  const { w, h } = useRoom();
  const open = w >= 520;
  const bw = Math.min(w, open ? 920 : 480);
  const bh = Math.min(h, Math.round(bw * (open ? 0.54 : 1.36)));
  const edge = open ? 10 : 8; // the cover round the pages
  const pad = open ? 14 : 10; // the white round the picture
  const pageW = open ? (bw - 2 * edge) / 2 : bw - 2 * edge;
  const inside = bh - 2 * edge;
  const picW = pageW - 2 * pad;
  const picH = open ? inside - 2 * pad : Math.min(picW * 0.68, inside * 0.52);
  const words = { w: pageW - 2 * pad - 16, h: open ? inside - 2 * pad : inside - picH - 3 * pad };
  const size = Math.max(20, Math.min(open ? 40 : 32, Math.sqrt((words.w * words.h * 0.72) / (text.length * 0.8))));
  return (
    <div className="fk-book relative" style={{ width: bw, height: bh, padding: edge }}>
      <div className={`flex size-full ${open ? "" : "flex-col"}`} key={page}>
        <div className="fk-page shrink-0" data-side={open ? "left" : "top"} style={{ width: pageW, padding: pad, paddingBottom: open ? pad : 0 }}>
          <div className="overflow-hidden" style={{ borderRadius: 14 }}>
            <SceneArt scene={scene} w={picW} h={picH} />
          </div>
        </div>
        <div className="fk-page grid min-h-0 flex-1 place-items-center" data-side={open ? "right" : "bottom"} style={{ padding: pad }}>
          <p className="text-balance text-center font-extrabold text-ink" style={{ fontSize: size, lineHeight: 1.36, maxWidth: words.w }}>
            {text}
          </p>
        </div>
        {open && page > 0 && <span className="fk-leaf" style={{ width: pageW, inset: `${edge}px ${edge}px ${edge}px auto` }} aria-hidden />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- counting
/** Some things of one kind to count, in rows of five on a white card. */
export function Things({ id, n }: { id: string; n: number }) {
  const { w, h } = useRoom();
  const cols = Math.min(5, n);
  const rows = Math.ceil(n / cols);
  const cell = Math.max(30, Math.floor(Math.min(n <= 3 ? 150 : 110, (w - 40) / cols - 8, (h - 32) / rows - 8)));
  return (
    <div className="fk-show grid justify-center gap-2 px-5 py-4" style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)` }}>
      {Array.from({ length: n }, (_, k) => (
        <ItemArt key={k} id={id} size={cell} />
      ))}
    </div>
  );
}

/** A word on a sign, or a number (`big`). */
export const WordSign = ({ big, children }: { big?: boolean; children: ReactNode }) => (
  <span className={`fk-sign block text-center font-extrabold leading-tight text-ink ${big ? "px-10 py-2 text-5xl short:text-4xl" : "px-7 py-2.5 text-3xl"}`}>{children}</span>
);

/**
 * An empty place. The one that is asked about has a question mark (`quiet`: not asked about, only empty); `children`,
 * what belongs there, comes in once it is found.
 */
export const Gap = ({ size, quiet, children }: { size: number; quiet?: boolean; children?: ReactNode }) => (
  <span className={`fk-gap relative grid shrink-0 place-items-center font-extrabold leading-none ${children ? "fk-gap-ok" : quiet ? "" : "fk-gap-now"}`} style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden>
    {children ? <span className="fk-pop grid place-items-center">{children}</span> : !quiet && "?"}
  </span>
);

// ---------------------------------------------------------------- shelf
/** Things on a wooden shelf, each on its plank. `children` draws place k at its size (px), at least `least`. */
export function Shelf({ n, max, gap = 12, least, children }: { n: number; max: number; gap?: number; least?: number; children: (k: number, size: number) => ReactNode }) {
  const { w, h } = useRoom();
  const pad = Math.min(22, Math.max(12, Math.round(w * 0.03)));
  const plank = 14;
  const { cols, size } = bestGrid(n, w - 2 * pad, h - 2 * pad, max, { gap, foot: plank, least });
  const rows = Array.from({ length: Math.ceil(n / cols) }, (_, r) => Array.from({ length: Math.min(cols, n - r * cols) }, (_, k) => r * cols + k));
  return (
    <div className="fk-shelf" style={{ padding: `${pad}px ${pad}px ${Math.round(pad * 0.8)}px` }}>
      {rows.map((row, r) => (
        <div key={r} style={{ marginTop: r ? gap : 0 }}>
          <div className="flex justify-center" style={{ gap, minWidth: cols * size + (cols - 1) * gap }}>
            {row.map((k) => (
              <Fragment key={k}>{children(k, size)}</Fragment>
            ))}
          </div>
          <div className="fk-plank" style={{ height: plank, marginInline: -pad + 7 }} />
        </div>
      ))}
    </div>
  );
}
/** A thing that stands on the shelf, with a small shadow under it. */
export const Standing = ({ size, children }: { size: number; children: ReactNode }) => (
  <span className="fk-standing relative grid place-items-center" style={{ width: size, height: size }}>
    {children}
  </span>
);

// ---------------------------------------------------------------- baskets
/** The height of a basket for each px of its width. */
export const BASKET = 0.78;
/** A woven basket, on its front a sign (a picture, and a name); `children`, what lies in it, looks out over the rim. */
export function Basket({ size, icon, name, children }: { size: number; icon?: ReactNode; name?: string; children?: ReactNode }) {
  const [f, defs] = useFills(["bark"]);
  const h = Math.round(size * BASKET);
  return (
    <span className="relative block" style={{ width: size, height: h }}>
      <svg viewBox="0 0 200 156" width={size} height={h} className="absolute inset-0" aria-hidden>
        <ellipse className="fk-line" cx="100" cy="52" rx="91" ry="17" fill="var(--pic-bark3)" />
      </svg>
      <span className="absolute inset-x-[9%] bottom-[59%] flex items-end justify-center">{children}</span>
      <svg viewBox="0 0 200 156" width={size} height={h} className="absolute inset-0" aria-hidden>
        {defs}
        <path className="fk-line" d="M9 54Q100 88 191 54C190 92 184 122 175 142Q170 153 157 153H43Q30 153 25 142C16 122 10 92 9 54Z" fill={f("bark")} />
        {/* The weave: rows of short strokes, every other row half a step on. */}
        <g fill="none" stroke="var(--pic-bark1)" strokeWidth="7" strokeLinecap="round" opacity=".6">
          <path d="M20 88Q100 118 180 88" strokeDasharray="13 17" />
          <path d="M22 106Q100 135 178 106" strokeDasharray="13 17" strokeDashoffset="15" />
          <path d="M27 124Q100 150 173 124" strokeDasharray="13 17" />
          <path d="M36 142Q100 156 164 142" strokeDasharray="13 17" strokeDashoffset="15" />
        </g>
        <path d="M10 53Q100 87 190 53" fill="none" stroke="var(--pic-bark3)" strokeWidth="17" strokeLinecap="round" />
        <path d="M10 51Q100 85 190 51" fill="none" stroke="var(--pic-bark1)" strokeWidth="12" strokeLinecap="round" strokeDasharray="11 7" />
      </svg>
      {(icon || name) && (
        <span className="absolute inset-x-0 bottom-[9%] flex h-[36%] items-center justify-center px-[9%]">
          <span className="fk-plate flex max-w-full items-center gap-1.5 px-3 py-1 font-extrabold leading-tight text-ink" style={{ fontSize: Math.max(14, Math.min(22, size * 0.085)) }}>
            {icon}
            {name && <span className="min-w-0 text-balance text-center">{name}</span>}
          </span>
        </span>
      )}
    </span>
  );
}
/** What lies in a basket, side by side; the more there is, the closer it lies. */
export function InBasket({ ids, size }: { ids: string[]; size: number }) {
  const n = ids.length;
  const item = Math.round(size * (n <= 3 ? 0.27 : n <= 6 ? 0.23 : 0.2));
  const step = n > 1 ? Math.min(item * 0.92, (size * 0.76 - item) / (n - 1)) : 0;
  return ids.map((id, k) => (
    <span key={id} className="fk-pop block shrink-0" style={{ marginLeft: k ? step - item : 0 }}>
      <ItemArt id={id} size={item} />
    </span>
  ));
}
