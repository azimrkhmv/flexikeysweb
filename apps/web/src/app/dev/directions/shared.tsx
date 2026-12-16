"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import type { Say } from "./texts";

// What the three directions share: the shape of their parts (so the style tile is the same page for all three), the
// heading that steps down when it is too long, eyes that follow a press, and one-time moments.

export type MockProps = { t: Say; lang: Lang; play: boolean };
export type BtnProps = {
  kind?: "main" | "second" | "quiet";
  /** Forces a look for still pictures: hover, pressed, focus, disabled, done. */
  state?: string;
  /** The bigger button of the child's screens. */
  child?: boolean;
  icon?: ReactNode;
  /** Said aloud when the button has only a picture. */
  label?: string;
  className?: string;
  onClick?: () => void;
  children?: ReactNode;
};
export type TileProps = { id: "apple" | "cat" | "ball" | "fish"; label: string; state?: string; onClick?: () => void };
/** Everything one direction gives to the style tile and the page. */
export type Kit = {
  name: string;
  line: string;
  feel: string;
  Button: ComponentType<BtnProps>;
  Cards: ComponentType<{ t: Say }>;
  Week: ComponentType<{ t: Say; lang: Lang; today?: "now" | "done"; plays?: number }>;
  ChildTile: ComponentType<TileProps>;
  tileStates: [state: string, note: string][];
  Cloudy: ComponentType<{ face: string; className?: string }>;
  faces: string[];
  motion: string;
  Motion: ComponentType<{ t: Say }>;
  Landing: ComponentType<MockProps>;
  Parent: ComponentType<MockProps>;
  Child: ComponentType<MockProps>;
};

/** No motion: the bar's "motion off", or the computer's own setting. */
export const isStill = (el: Element | null) => !!el?.closest("[data-still]") || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs `fn` once, `ms` after the page opens, when `on`. */
export function useMoment(fn: () => void, ms: number, on = true) {
  const last = useRef(fn);
  useEffect(() => {
    last.current = fn;
  });
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => last.current(), ms);
    return () => clearTimeout(id);
  }, [ms, on]);
}

/** A heading that takes the next smaller step of its type table (`data-step`) when it needs more lines than `--max`. */
export function Fit({ as: As = "h1", className, children }: { as?: "h1" | "h2" | "p"; className: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      delete el.dataset.step;
      for (const step of ["1", "2"]) {
        const css = getComputedStyle(el);
        if (Math.round(el.offsetHeight / parseFloat(css.lineHeight)) <= Number(css.getPropertyValue("--max") || 9) && el.scrollWidth <= el.clientWidth) return;
        el.dataset.step = step;
      }
    };
    fit();
    document.fonts.ready.then(fit);
    document.fonts.addEventListener("loadingdone", fit);
    window.addEventListener("resize", fit);
    return () => {
      document.fonts.removeEventListener("loadingdone", fit);
      window.removeEventListener("resize", fit);
    };
  }, [children]);
  return (
    <As ref={ref} className={className}>
      {children}
    </As>
  );
}

/** Eyes that look at what you press: spread `bind` on the mock, give `eyes` to Cloudy's CSS (`--lx`, `--ly`: -1 to 1). */
export function useLook(rest: [number, number] = [0, 0], back?: number) {
  const [at, setAt] = useState(rest);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const look = (e: PointerEvent | MouseEvent) => {
    const target = (e.target as Element).closest("button, [data-press]");
    const him = [...e.currentTarget.querySelectorAll("[data-eyes]")].find((x) => x.getClientRects().length);
    if (!target || !him) return;
    const [a, b] = [target.getBoundingClientRect(), him.getBoundingClientRect()];
    const [x, y] = [a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2];
    const far = Math.hypot(x, y) || 1;
    setAt([x / far, y / far]);
    clearTimeout(timer.current);
    if (back) timer.current = setTimeout(() => setAt(rest), back);
  };
  return { bind: { onPointerDown: look, onClick: look }, eyes: { "--lx": at[0], "--ly": at[1] } as CSSProperties };
}

/** The child's round: apple is right, the others become "tried". Cloudy listens for a moment after the speaker. */
export function useRound(play: boolean) {
  const [tried, setTried] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  const [listening, setListening] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useMoment(() => setRight(true), 900, play);
  const pick = useCallback((id: string) => (id === "apple" ? setRight(true) : setTried((x) => [...x, id])), []);
  return {
    right,
    listening,
    pick,
    stateOf: (id: string) => (right && id === "apple" ? "right" : tried.includes(id) ? "tried" : undefined),
    listen: () => {
      setListening(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setListening(false), 1600);
    },
    next: () => {
      setTried([]);
      setRight(false);
    },
  };
}
export const PICTURES = ["cat", "apple", "fish", "ball"] as const;

/** Monday done, Tuesday paused, Wednesday today, the rest coming (D1 1.5). */
export const WEEK = ["done", "paused", "today", "coming", "coming", "coming", "coming"] as const;

/** The line a screen reader says for a day; the day's look is only a picture. */
export const Aloud = ({ children }: { children: ReactNode }) => <span className="sr-only">{children}</span>;
