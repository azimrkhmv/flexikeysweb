"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Enter } from "./anim";

// The room of a game (B241). Every game knows how much of the screen it has and fills it: `Frame` with `fit` measures the
// place between its title and its button, and whatever stands there asks `useRoom()` and works out its own size.

export type Box = { w: number; h: number };

/** Its value is the place, in px, that what is inside may fill. A part with a smaller place gets its own `Room`. */
export const Room = createContext<Box>({ w: 0, h: 0 });
export const useRoom = () => useContext(Room);
/** Something drawn on the spot that needs the size of its room. */
export const Filled = ({ children }: { children: (room: Box) => ReactNode }) => children(useRoom());

/**
 * An element's `ref` and its size without its padding: known before the first paint, and again whenever it changes.
 * `guess`: its size until then.
 */
export function useBox<E extends HTMLElement = HTMLDivElement>(guess: Box = { w: 0, h: 0 }) {
  const [box, setBox] = useState(guess);
  const element = useRef<E>(null);
  const read = useCallback(() => {
    const el = element.current;
    if (!el) return;
    const s = getComputedStyle(el);
    const w = Math.floor(el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight));
    const h = Math.floor(el.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom));
    setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
  }, []);
  const attach = useCallback((el: E | null) => {
    if (!el) return;
    element.current = el;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => {
      watch.disconnect();
      element.current = null;
    };
  }, [read]);
  // After every render: a new room changes the size at once, and what is beside it must not follow one frame later.
  useLayoutEffect(read);
  return [attach, box] as const;
}

/** The least height of a game's place: [upright, on a low, wide screen (a laptop, a phone held sideways)]. */
export type Fit = number | [number, number];

/** The height a game needs upright: `Under` in a wide room lower than that puts the picture beside its cards. */
const Upright = createContext(0);

/**
 * All the screen has left between the title and the button, and at least `fit` px. When the words of a language still
 * need more, it grows and the page scrolls: a game never covers its own title or button. What is inside then keeps the
 * size it has: it is not told about the px won, or it would fill those too. (A `Room` around it is the first guess: a
 * test without a screen.)
 */
export function Place({ fit, children }: { fit: Fit; children: ReactNode }) {
  const [room, setRoom] = useState(useRoom());
  const [, again] = useReducer((k: number) => k + 1, 0);
  const place = useRef<HTMLDivElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const last = useRef({ w: 0, h: 0, screen: 0 });
  const looks = useRef(0);
  const drawn = room.w > 0;
  // After every render on purpose: any of them can change what is inside. It settles, an equal room is no new one.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = place.current!;
    const was = last.current;
    // Grown, on the same screen: its own room is the one it had (letting it shrink to look would move the page).
    if (!el.style.minHeight || el.clientWidth !== was.w || innerHeight !== was.screen) {
      el.style.minHeight = "";
      last.current = { w: el.clientWidth, h: el.clientHeight, screen: innerHeight };
    }
    const { w, h } = last.current;
    const need = inside.current?.clientHeight ?? 0;
    const high = need > h + 1;
    setRoom((r) => (r.w === w && r.h === h ? r : { w, h }));
    // Too high: what is inside has perhaps only now learned its own sizes (useBox) or its new room, and wants less in the
    // next pass, before anything is painted. So it grows only when it is still too high then.
    if (high && !el.style.minHeight && looks.current++ < 2) return again();
    looks.current = 0;
    el.style.minHeight = high ? `${need}px` : "";
  });
  useEffect(() => {
    const watch = new ResizeObserver(again);
    watch.observe(place.current!);
    if (inside.current) watch.observe(inside.current);
    return () => watch.disconnect();
  }, [drawn]);
  const [up, side] = typeof fit === "number" ? [fit, fit] : fit;
  return (
    <div ref={place} className="fk-room" style={{ "--fit": `${up}px`, "--fit-side": `${side}px` } as CSSProperties}>
      {drawn && (
        <Room value={room}>
          <Upright value={up}>
            <Enter className="absolute inset-0 flex flex-col items-center justify-center">
              <div ref={inside} className="flex w-full flex-col items-center gap-4 short:gap-3">
                {children}
              </div>
            </Enter>
          </Upright>
        </Room>
      )}
    </div>
  );
}

/** Tells the game around it how big its room is, for a button that stands outside it. */
export function RoomSize({ set }: { set: (room: Box) => void }) {
  const room = useRoom();
  useLayoutEffect(() => set(room), [room, set]);
  return null;
}

/** The least size of a card a child presses (px). */
export const LEAST = 60;
type Grid = { gap?: number; ratio?: number; foot?: number; maxCols?: number; near?: number; least?: number };

/**
 * How `n` cards stand in a w × h room: the columns, and the width of one card. Of the grids whose cards are nearly as
 * big as they can be, the one that leaves the fewest empty places in its last row: 10 cards are 5 and 5, never 3, 3, 3
 * and 1. When two are as good, the one shaped more like the room. `ratio`: a card's height for each px of its width;
 * `foot`: px under each card (its word); `near`: how near the biggest size is near enough; `least`: the smallest card
 * (a thing nobody presses may be smaller than `LEAST`).
 */
export function bestGrid(n: number, w: number, h: number, max: number, { gap = 12, ratio = 1, foot = 0, maxCols = n, near = 0.86, least = LEAST }: Grid = {}) {
  const grids = Array.from({ length: Math.min(n, maxCols) }, (_, i) => {
    const cols = i + 1;
    const rows = Math.ceil(n / cols);
    const wide = (w - i * gap) / cols;
    const off = Math.abs(Math.log((cols * h) / (rows * ratio * w)));
    return { cols, wide, size: Math.min(max, wide, ((h - (rows - 1) * gap) / rows - foot) / ratio), empty: cols * rows - n, off };
  }).filter((g) => g.cols === 1 || g.wide >= least);
  const top = Math.max(...grids.map((g) => g.size));
  const [best] = grids.filter((g) => g.size >= top * (top > 0 ? near : 1)).sort((a, b) => a.empty - b.empty || b.size - a.size || a.off - b.off);
  return { cols: best.cols, size: Math.max(least, Math.floor(best.size)) };
}

/** In a small room cards stand closer, but always the child's own spacing apart (`gap` is that and 12 px more). */
export const gapIn = ({ w, h }: Box, gap: number) => Math.min(gap, Math.max(8, gap - 12, Math.round(Math.min(w, h * 1.6) * 0.045)));

/** Cards that fill the room, the last row in the middle. `children` draws one of them at its size. */
export function Cards<T extends string | number>({ ids, max, gap: most = 12, children, ...grid }: Grid & { ids: readonly T[]; max: number; children: (id: T, size: number, index: number) => ReactNode }) {
  const room = useRoom();
  const gap = gapIn(room, most);
  const { cols, size } = bestGrid(ids.length, room.w, room.h, max, { ...grid, gap });
  return (
    // `shrink-0`: half a pixel less than its width, and the last card of a row would stand in a new one.
    <div className="flex shrink-0 flex-wrap justify-center" style={{ gap, width: cols * size + (cols - 1) * gap }}>
      {ids.map((id, i) => (
        <Fragment key={`${id}${i}`}>{children(id, size, i)}</Fragment>
      ))}
    </div>
  );
}

/**
 * A picture above what belongs to it; beside it when the room is wide and too low for that (a phone held sideways, a low
 * window). `share`: how much of the room the picture may take; the rest is for `children`.
 */
export function Under({ picture, share = 0.4, children }: { picture: ReactNode; share?: number; children: ReactNode }) {
  const room = useRoom();
  const upright = useContext(Upright);
  const side = room.w > room.h * 1.5 && room.h < Math.max(330, upright);
  // (Beside it the cards keep 200 px.)
  const most = side ? { w: Math.round(Math.min(room.w * Math.max(0.36, share), room.w - 220)), h: room.h } : { w: room.w, h: Math.round(room.h * share) };
  const [picRef, pic] = useBox(most);
  const gap = side ? 20 : Math.min(26, Math.max(12, Math.round(room.h * 0.045)));
  return (
    <div className={`flex max-w-full items-center justify-center ${side ? "" : "flex-col"}`} style={{ gap }}>
      <Room value={most}>
        <div ref={picRef} className="shrink-0" style={{ maxWidth: side ? most.w : "100%" }}>
          {picture}
        </div>
      </Room>
      <Room value={side ? { w: room.w - pic.w - gap, h: room.h } : { w: room.w, h: room.h - pic.h - gap }}>{children}</Room>
    </div>
  );
}
