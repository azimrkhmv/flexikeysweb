// What /dev/directions shows, kept in the address.
export const CHOICES = {
  d: ["a", "b", "c", "d", "e", "f", "g", "h"],
  s: ["all", "landing", "parent", "child", "tile"],
  m: ["light", "dark"],
  l: ["uz", "ru", "en"],
  w: ["phone", "desktop"],
  motion: ["on", "off"],
} as const;

export type View = { [K in keyof typeof CHOICES]: (typeof CHOICES)[K][number] } & {
  /** The long child's name (Muhammadali) in the parent mock: `&name=long`. */
  long: boolean;
  /** Only the mock, without the bar: what the phone frame loads. */
  bare: boolean;
  /** The mock shows a status bar on top: inside the drawn phones of E to H. */
  frame: boolean;
  /** Play the parent's and the child's moment without a press: "play the motion again". */
  play: boolean;
};

/** E to H (after the team's pictures): light only and without a style tile. */
export const isSoft = (d: string) => d >= "e";
export const tidy = (v: View): View => (isSoft(v.d) ? { ...v, m: "light", s: v.s === "tile" ? "all" : v.s } : v);

export function viewOf(q: Record<string, string | string[] | undefined>): View {
  const pick = <K extends keyof typeof CHOICES>(k: K) => ((CHOICES[k] as readonly unknown[]).includes(q[k]) ? q[k] : CHOICES[k][0]) as View[K];
  // Nothing chosen yet: F, all screens. An old address that names only A to D opens the style tile, as before.
  const d = q.d === undefined ? "f" : pick("d");
  const s = q.s === undefined && q.d !== undefined && !isSoft(d) ? "tile" : pick("s");
  return tidy({ d, s, m: pick("m"), l: pick("l"), w: pick("w"), motion: pick("motion"), long: q.name === "long", bare: q.bare === "1", frame: q.frame === "1", play: q.play === "1" });
}

export const addressOf = ({ d, s, m, l, w, motion, long, bare, frame, play }: View) =>
  `/dev/directions?${new URLSearchParams({ d, s, m, l, w, motion, ...(long && { name: "long" }), ...(bare && { bare: "1" }), ...(frame && { frame: "1" }), ...(play && { play: "1" }) })}`;
