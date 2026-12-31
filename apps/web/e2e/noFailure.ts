import type { Page } from "@playwright/test";
import { TONES } from "../src/lib/audio";

// B211, product rule 7: "The child's screens never show failure: no timer, no red, no X, no failure sound."
// `watchChild` puts a watcher into the page before the app starts. It writes down every sound the app asks for, and it
// can look at the whole page: what is red, which cross signs, clocks and numbers are visible. A look before a wrong
// answer and looks after it are compared, so red that is part of the task (a red apple, content/taskColors.ts) is fine
// and red that appears because of the answer is not.

export interface Note {
  type: string;
  freq: number;
  /** Where a gliding note ends (else the same as `freq`). */
  to: number;
  /** Begins at once, so it is the first note of a sound; the notes after it are planned for a little later. */
  first: boolean;
  loud: number;
}
export interface Heard {
  notes: Note[];
  /** Recorded sounds and vibrations: no game has any (the recorded voice is in `said`). */
  clips: string[];
  said: string[];
}

declare global {
  interface Window {
    fkWatch: ReturnType<typeof install>;
  }
}

/** Runs in the page, before the app. It must not use anything from outside its own body. */
function install() {
  // ---------------------------------------------------------------- sounds
  let heard: Heard = { notes: [], clips: [], said: [] };
  const peak = new WeakMap<AudioParam, number>();
  const last = new WeakMap<AudioParam, number>();
  const goesTo = new WeakMap<AudioNode, AudioNode>();
  for (const f of ["setValueAtTime", "linearRampToValueAtTime", "exponentialRampToValueAtTime"] as const) {
    const real = AudioParam.prototype[f];
    AudioParam.prototype[f] = function (v: number, t: number) {
      peak.set(this, Math.max(peak.get(this) ?? 0, v));
      last.set(this, v);
      return real.call(this, v, t);
    };
  }
  const connect = AudioNode.prototype.connect as (...a: unknown[]) => AudioNode;
  AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
    if (a[0] instanceof AudioNode) goesTo.set(this, a[0]);
    return connect.apply(this, a);
  } as typeof AudioNode.prototype.connect;
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (when = 0) {
    const out = goesTo.get(this);
    const freq = this.frequency.value;
    heard.notes.push({ type: this.type, freq, to: last.get(this.frequency) ?? freq, first: when <= this.context.currentTime + 0.005, loud: out instanceof GainNode ? (peak.get(out.gain) ?? out.gain.value) : 1 });
    return start.call(this, when);
  };
  const playBuffer = AudioBufferSourceNode.prototype.start;
  // The recorded voice (B171) is the only sound file of a game: known by where its bytes came from. What it says comes
  // with the event "fk-voice" (lib/audio.ts), and is judged as every other word.
  const voice = new WeakSet<object>();
  const bytes = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () {
    const b = await bytes.call(this);
    if (new URL(this.url, location.href).pathname.startsWith("/audio/")) voice.add(b);
    return b;
  };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = async function (b: ArrayBuffer) {
    const ours = voice.has(b);
    const out = await decode.call(this, b);
    if (ours) voice.add(out);
    return out;
  };
  window.addEventListener("fk-voice", (e) => void heard.said.push((e as CustomEvent<string>).detail));
  AudioBufferSourceNode.prototype.start = function (...a: number[]) {
    if (!this.buffer || !voice.has(this.buffer)) heard.clips.push("an audio buffer");
    return playBuffer.apply(this, a as []);
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    heard.clips.push(`the recording ${this.currentSrc || this.src}`);
    return play.call(this);
  };
  navigator.vibrate = () => {
    heard.clips.push("a vibration");
    return true;
  };
  // A voice for every language on every machine: a computer without one says nothing, and there is nothing to check.
  const voices = ["uz", "ru", "en"].map((lang) => ({ lang, name: lang, voiceURI: lang, localService: true, default: false }));
  const speech = Object.assign(new EventTarget(), { getVoices: () => voices, speak: (u: { text: string }) => void heard.said.push(u.text), cancel() {}, pause() {}, resume() {} });
  Object.defineProperty(window, "speechSynthesis", { value: speech });
  Object.defineProperty(window, "SpeechSynthesisUtterance", {
    value: class {
      constructor(public text: string) {}
    },
  });
  // The theme-world games shuffle with Math.random: the same game on every run.
  let seed = 7;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // A test that moves the page's clock on (page.clock.fastForward) does not move the browser's own animations. motion
  // starts them at the time of the page's clock, so they would begin much later and leave new cards invisible: now, then.
  const began = Object.getOwnPropertyDescriptor(Animation.prototype, "startTime")!;
  Object.defineProperty(Animation.prototype, "startTime", {
    ...began,
    set(t: number | null) {
      began.set!.call(this, t === null ? t : Math.min(t, Number(document.timeline.currentTime)));
    },
  });

  // ---------------------------------------------------------------- the look of the page
  type Count = Record<string, number>;
  interface Look {
    red: Count;
    signs: Count;
    time: Count;
    numbers: string;
    progress: number;
    bars: Map<Element, [w: number, h: number, dash: number]>;
  }
  const add = (m: Count, k: string) => void (m[k] = (m[k] ?? 0) + 1);

  let pen: CanvasRenderingContext2D | null = null;
  const known = new Map<string, boolean>();
  /** A reddish colour as it looks on white: from a pale pink-red to a dark red, not orange and not pink-purple. */
  const isRed = (color: string) => {
    let red = known.get(color);
    if (red === undefined) {
      pen ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
      pen.fillStyle = "white";
      pen.fillRect(0, 0, 1, 1);
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      const hue = ((60 * (g - b)) / (spread || 1) + 360) % 360;
      red = spread >= 30 && r === Math.max(r, g, b) && (hue <= 18 || hue >= 342);
      known.set(color, red);
    }
    return red;
  };
  const COLOR = /(?:rgba?|hsla?|color|oklab|oklch|lab|lch)\([^()]*\)/g;

  // Cross signs and other signs of "wrong", and words of failure (the same words as lib/i18n.test.ts).
  const SIGN = /[✕✖✗✘❌❎⨯⨉☒☓╳🚫⛔🛑🔴❗‼👎💔⚠]/gu;
  const WORD = /(?<![\p{L}])(?:x|wrong|fail(?:ed)?|incorrect|mistake|oops|неправильно|неверно|ошибка|xato|notoʻgʻri)(?![\p{L}])/giu;
  const CROSS_ICON = /lucide-(?:x|(?:[a-z]+-)*x|ban|frown|thumbs-down|heart-crack|(?:octagon|circle|triangle)-alert)(?:\s|$)/;
  const CLOCK = /[⏰⏱⏲⌛⏳🕐-🕧]/gu;
  const CLOCK_TEXT = /\b\d{1,2}:\d{2}\b|\b\d+\s?(?:s|sec|secs|seconds?|soniya|с|сек\p{L}*)(?![\p{L}])/giu;
  const CLOCK_ICON = /lucide-(?:[a-z]+-)*(?:clock|timer|hourglass|watch|history)/;

  type Line = [x1: number, y1: number, x2: number, y2: number];
  const straight = new Map<string, Line[]>();
  /** The straight strokes of a drawn path (each `M…` part is one). */
  const strokesOf = (d: string) => {
    let lines = straight.get(d);
    if (!lines) {
      lines = [];
      for (const part of d.split(/(?=M)/)) {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("d", part);
        const len = p.getTotalLength();
        if (!len) continue;
        const [a, b] = [p.getPointAtLength(0), p.getPointAtLength(len)];
        if (Math.hypot(a.x - b.x, a.y - b.y) > 0.98 * len) lines.push([a.x, a.y, b.x, b.y]);
      }
      straight.set(d, lines);
    }
    return lines;
  };
  /** A cross drawn by hand: two diagonal strokes of about one length through each other's middle. */
  const hasCross = (svg: SVGSVGElement) => {
    const lines: Line[] = [];
    for (const el of svg.querySelectorAll<SVGGraphicsElement>("path,line")) {
      const m = el.getScreenCTM();
      if (!m) continue;
      const own: Line[] = el instanceof SVGLineElement ? [[el.x1.baseVal.value, el.y1.baseVal.value, el.x2.baseVal.value, el.y2.baseVal.value]] : strokesOf(el.getAttribute("d") ?? "");
      for (const [a, b, c, d] of own) lines.push([m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f, m.a * c + m.c * d + m.e, m.b * c + m.d * d + m.f]);
    }
    const of = ([a, b, c, d]: Line) => ({ len: Math.hypot(c - a, d - b), x: (a + c) / 2, y: (b + d) / 2, turn: ((Math.atan2(d - b, c - a) * 180) / Math.PI + 360) % 180 });
    const parts = lines.map(of).filter((l) => l.len > 4 && l.turn % 90 > 20 && l.turn % 90 < 70);
    return parts.some((p, i) => parts.some((q, k) => k > i && Math.floor(p.turn / 90) !== Math.floor(q.turn / 90) && Math.hypot(p.x - q.x, p.y - q.y) < 0.2 * p.len && p.len / q.len > 0.6 && p.len / q.len < 1.7));
  };

  const look = (): Look => {
    const out: Look = { red: {}, signs: {}, time: {}, numbers: "", progress: 0, bars: new Map() };
    const text = (s: string) => {
      for (const m of s.match(SIGN) ?? []) add(out.signs, `the sign ${m}`);
      for (const m of s.match(WORD) ?? []) add(out.signs, `the word "${m}"`);
      for (const m of s.match(CLOCK) ?? []) add(out.time, m);
      for (const m of s.match(CLOCK_TEXT) ?? []) add(out.time, `the time "${m}"`);
      if (/\d/.test(s)) out.numbers += `${s.trim()} | `;
    };
    const paint = (cs: CSSStyleDeclaration, drawn: boolean, words: boolean) => {
      const values: [string, string][] = [["background", `${cs.backgroundColor} ${cs.backgroundImage}`], ["shadow", `${cs.boxShadow} ${cs.filter}`]];
      if (words) values.push(["text", `${cs.color} ${cs.textShadow}`]);
      for (const side of ["Top", "Right", "Bottom", "Left"] as const) if (cs[`border${side}Style`] !== "none" && cs[`border${side}Width`] !== "0px") values.push(["border", cs[`border${side}Color`]]);
      if (cs.outlineStyle !== "none" && cs.outlineWidth !== "0px") values.push(["outline", cs.outlineColor]);
      if (drawn) values.push(["fill", cs.fill], ["stroke", cs.stroke]);
      for (const [what, value] of values) for (const c of value.match(COLOR) ?? []) if (isRed(c)) add(out.red, `${what} ${c}`);
      if (cs.backgroundImage.includes("conic-gradient")) add(out.time, "a ring that fills or empties");
    };
    for (const el of document.body.querySelectorAll<HTMLElement | SVGElement>("*")) {
      // `p:has(+ main)`: the line for grown-ups above the game on /demo/games ("Remembers … for 4 seconds").
      if (/^(?:script|style|template|noscript|defs)$/i.test(el.tagName) || el.matches("p:has(+ main)") || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      // Chrome calls the parts of a hidden drawing visible (Cloudy's winter hat out of season, B262): what is not drawn has no box.
      if (el instanceof SVGElement && !el.getClientRects().length) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join("");
      if (own.trim() && el.tagName !== "OPTION") text(own);
      const label = el.getAttribute("aria-label");
      if (label) for (const m of label.match(WORD) ?? []) add(out.signs, `the word "${m}"`);
      const svg = el instanceof SVGElement;
      const cs = getComputedStyle(el);
      // Cloudy's cheeks (components/Mascot.tsx) are pink whatever happens, and he comes and goes between the screens.
      if (el.getAttribute("fill") !== "var(--cheek)") paint(cs, svg && !(el instanceof SVGSVGElement), !!own.trim());
      for (const side of ["::before", "::after"]) {
        const ps = getComputedStyle(el, side);
        if (ps.content === "none" || ps.content === "normal") continue;
        const words = ps.content.replace(/^"|"$/g, "");
        if (words) text(words);
        paint(ps, false, !!words);
      }
      if (el instanceof SVGSVGElement) {
        const name = el.getAttribute("class") ?? "";
        if (CROSS_ICON.test(name)) add(out.signs, `the icon ${name}`);
        else if (hasCross(el)) add(out.signs, "a drawn cross");
        if (CLOCK_ICON.test(name)) add(out.time, `the icon ${name}`);
      }
      if (el.matches("[role=timer],progress,meter,time")) add(out.time, `a <${el.tagName.toLowerCase()}> timer`);
      if (el.getAttribute("role") === "progressbar") out.progress = Number(el.getAttribute("aria-valuenow"));
      // Cloudy blinks, breathes and turns round himself beside the game (B240): he is no bar, whatever part of him gets smaller.
      // Nor is the water in the pipes (B241), which flows as long as the pipe is there.
      if (!el.firstElementChild && !own.trim() && !el.closest(".fk-mascot, .fk-flow")) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height) out.bars.set(el, [r.width, r.height, parseFloat(cs.strokeDashoffset) || 0]);
      }
    }
    // A bar or a ring that empties by an animation: it runs once, for a second or more, and changes one direction only.
    for (const a of document.getAnimations()) {
      const t = a.effect?.getComputedTiming();
      if (a.playState !== "running" || !(a.effect instanceof KeyframeEffect) || t?.iterations !== 1 || Number(t.duration) < 1000 || a.effect.target?.closest(".fk-mascot")) continue;
      const frames = JSON.stringify(a.effect.getKeyframes());
      if (/"(?:width|height|inlineSize|blockSize|strokeDashoffset|strokeDasharray|clipPath|backgroundSize|backgroundPosition\w*)":|scale[XY]\(/.test(frames)) add(out.time, "a bar that moves with the time");
    }
    return out;
  };

  // ---------------------------------------------------------------- what the tests ask
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let before = look0();
  function look0(): Look {
    return { red: {}, signs: {}, time: {}, numbers: "", progress: 0, bars: new Map() };
  }
  const more = (what: string, a: Count, b: Count) => Object.keys(b).filter((k) => b[k] > (a[k] ?? 0)).map((k) => `${what}: ${k}`);
  /** Clocks and countdowns are never there, whatever happened. (🕐 is the picture of the word "clock" in content/words.ts.) */
  const clocks = (l: Look) => Object.keys(l.time).filter((k) => k !== "🕐").map((k) => `a timer: ${k}`);
  const take = () => {
    const h = heard;
    heard = { notes: [], clips: [], said: [] };
    return h;
  };
  /** Waits until the page has come to rest (cards slid in, a round begun), then remembers its look. */
  const settle = async () => {
    const same = (l: Look) => JSON.stringify([l.red, l.signs, l.time, l.numbers]);
    before = look();
    for (let k = 0, calm = 0; k < 60 && calm < 2; k++) {
      await wait(50);
      const now = look();
      // Cards still slide in (a fifth of a second); the stars of a finished round fly for a second, no need to wait.
      const coming = document.getAnimations().some((a) => {
        const t = a.effect?.getComputedTiming();
        return a.playState === "running" && t?.iterations === 1 && Number(t.duration) < 900;
      });
      calm = !coming && same(now) === same(before) ? calm + 1 : 0;
      before = now;
    }
    const cards = targets([]);
    const hidden = cards.length > 0 && !cards.some((b) => b.checkVisibility({ opacityProperty: true })) ? ["nothing the child can choose is visible: the test looked too early"] : [];
    return [...clocks(before), ...hidden];
  };
  const targets = (skip: string[]) => [...document.querySelectorAll<HTMLElement>("main [data-fk-target]:not([disabled]):not([data-scan-skip])")].filter((b) => !skip.includes(b.getAttribute("aria-label") ?? ""));
  return {
    take,
    settle,
    /** The names of the things the child can choose now (not the helpers in `skip`). */
    choices: (skip: string[]) => targets(skip).map((b) => b.getAttribute("aria-label") ?? ""),
    /** Presses one of them, by its number or its name, and gives the sounds of the press. */
    press(which: number | string, skip: string[]) {
      const all = targets(skip);
      const b = typeof which === "number" ? all[which % all.length] : all.find((x) => x.getAttribute("aria-label") === which);
      if (!b) return null;
      take();
      b.click(); // as a key or a switch presses it
      return { label: b.getAttribute("aria-label") ?? "", heard: take() };
    },
    /** Looks at the page again and again for `ms`, and says what of rule 7 appeared since the last `settle`. */
    async appeared(ms: number) {
      const found = new Set<string>();
      for (const end = performance.now() + ms; ; ) {
        await wait(30);
        const now = look();
        for (const p of [...more("red", before.red, now.red), ...more("a failure sign", before.signs, now.signs), ...more("a timer", before.time, now.time), ...clocks(now)]) found.add(p);
        if (now.progress < before.progress) found.add("the progress went back");
        if (now.numbers !== before.numbers) found.add(`a number changed: "${before.numbers}" is now "${now.numbers}"`);
        if (performance.now() >= end) return [...found];
      }
    },
    /** Nobody pressed anything since the last `settle`: no number may have changed, and no bar may have become shorter. */
    async idle() {
      await wait(50);
      const now = look();
      const found = clocks(now);
      if (now.numbers !== before.numbers) found.push(`a timer: a number changes by itself: "${before.numbers}" is now "${now.numbers}"`);
      for (const [el, [w, h, dash]] of before.bars) {
        const b = now.bars.get(el);
        if (!b) continue;
        // Cloudy, drops and leaves sway by 2 degrees all the time (.fk-float): a tilt alone changes a side by up to 5% of the other.
        const sway = el.closest(".fk-float") ? 0.05 * Math.max(w, h) : 0;
        const shorter = (a: number, z: number, c: number, y: number) => a - z > 1 + sway && Math.abs(c - y) < 1 + sway;
        if (shorter(w, b[0], h, b[1]) || shorter(h, b[1], w, b[0]) || dash !== b[2]) found.push(`a timer: a bar changes by itself: ${el.outerHTML.slice(0, 160)}`);
      }
      return found;
    },
  };
}

/** Call before the page is opened. */
export async function watchChild(page: Page) {
  await page.addInitScript(`window.fkWatch = (${install.toString()})();`);
}

/** The notes of each sound. */
export function soundsOf(notes: Note[]): Note[][] {
  const out: Note[][] = [];
  for (const n of notes) if (n.first || !out.length) out.push([n]);
    else out[out.length - 1].push(n);
  return out;
}

const FAILURE_WORDS = /wrong|fail|incorrect|mistake|\bno\b|\bbad\b|неправильно|неверно|ошибка|xato|notoʻgʻri/i;
/** What makes a sound a failure sound: a buzzer (harsh, low or loud), falling notes, a vibration or a recording, a word of failure. */
export function failureSounds(h: Heard): string[] {
  const bad = h.clips.map((c) => `${c} was played`);
  for (const s of soundsOf(h.notes)) {
    const name = `${s.map((n) => `${n.type} ${n.freq} Hz`).join(", ")}`;
    if (s.some((n) => n.type !== "sine" && n.type !== "triangle")) bad.push(`a harsh sound: ${name}`);
    if (s.some((n) => Math.min(n.freq, n.to) < 260)) bad.push(`a low buzzer: ${name}`);
    if (s.some((n) => n.loud > 0.2)) bad.push(`a loud sound: ${name}`);
    if (s.some((n, i) => n.to < n.freq || (i > 0 && n.freq < s[i - 1].freq))) bad.push(`falling notes: ${name}`);
  }
  return [...bad, ...h.said.filter((t) => FAILURE_WORDS.test(t)).map((t) => `"${t}" was said`)];
}

/** The app's name of a sound, or "unknown" for one that is not in lib/audio.ts. */
export const kindOf = (s: Note[]) => Object.entries(TONES).find(([, tones]) => tones.length === s.length && tones.every(([f], i) => f === s[i].freq))?.[0] ?? "unknown";
/** The game took the answer as a wrong one: it asked for the "soft" sound, or for one the app has no name for. */
export const heardWrong = (h: Heard) => h.clips.length > 0 || soundsOf(h.notes).some((s) => ["soft", "unknown"].includes(kindOf(s)));
/** No sound at all, as after a touch that missed (product rule 5). */
export const silent = (h: Heard) => !h.notes.length && !h.clips.length && !h.said.length;
