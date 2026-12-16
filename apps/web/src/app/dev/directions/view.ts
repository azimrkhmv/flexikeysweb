// What /dev/directions shows, kept in the address.
export const CHOICES = {
  d: ["a", "b", "c", "d"],
  s: ["tile", "landing", "parent", "child"],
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
  /** Play the parent's and the child's moment without a press: "play the motion again". */
  play: boolean;
};

export function viewOf(q: Record<string, string | string[] | undefined>): View {
  const pick = <K extends keyof typeof CHOICES>(k: K) => ((CHOICES[k] as readonly unknown[]).includes(q[k]) ? q[k] : CHOICES[k][0]) as View[K];
  return { d: pick("d"), s: pick("s"), m: pick("m"), l: pick("l"), w: pick("w"), motion: pick("motion"), long: q.name === "long", bare: q.bare === "1", play: q.play === "1" };
}

export const addressOf = ({ d, s, m, l, w, motion, long, bare, play }: View) =>
  `/dev/directions?${new URLSearchParams({ d, s, m, l, w, motion, ...(long && { name: "long" }), ...(bare && { bare: "1" }), ...(play && { play: "1" }) })}`;
