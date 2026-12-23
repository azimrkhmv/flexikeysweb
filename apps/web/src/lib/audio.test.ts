import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { failureSounds, heardWrong, kindOf, type Heard, type Note } from "../../e2e/noFailure";
import { areaMessages } from "@/messages";
import { TONES } from "./audio";

// B211, product rule 7: no failure sound. The app makes its sounds in lib/audio.ts only; here each of them is played
// and judged with the same rules as in the browser (e2e/no-failure.e2e.ts): no buzzer, no falling notes, nothing loud.

const said = (...words: string[]): Heard => ({ notes: [], clips: [], said: words });

/** The notes `sfx` asks the browser for. A fresh copy of the module each time: it keeps its AudioContext. */
async function played(kind: keyof typeof TONES): Promise<Heard> {
  const notes: Note[] = [];
  let loud = 0;
  const gain = { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: (v: number) => void (loud = Math.max(loud, v)) }, connect: (x: unknown) => x };
  class Ctx {
    state = "running";
    currentTime = 0;
    destination = {};
    createGain = () => gain;
    createOscillator() {
      const osc = { type: "sine", frequency: { value: 440 }, connect: (x: unknown) => x, stop: () => {}, start: (at: number) => void notes.push({ type: osc.type, freq: osc.frequency.value, to: osc.frequency.value, first: at === 0, loud }) };
      return osc;
    }
  }
  vi.stubGlobal("window", {});
  vi.stubGlobal("AudioContext", Ctx);
  vi.resetModules();
  const audio = await import("./audio");
  audio.unlockAudio();
  audio.sfx(kind);
  vi.unstubAllGlobals();
  return { notes, clips: [], said: [] };
}

describe("no failure sound (rule 7)", () => {
  for (const kind of Object.keys(TONES) as (keyof typeof TONES)[])
    it(`"${kind}" is a gentle sound`, async () => {
      const heard = await played(kind);
      expect(heard.notes.length).toBe(TONES[kind].length);
      expect(kindOf(heard.notes)).toBe(kind);
      expect(failureSounds(heard)).toEqual([]);
    });

  it("what Cloudy says after a wrong answer has no word of failure, in every language", () => {
    for (const lang of ["en", "uz", "ru"] as const) {
      const lines = Object.entries(areaMessages.play[lang] as Record<string, string>).filter(([k]) => k.startsWith("play.try."));
      expect(lines.length).toBeGreaterThan(0);
      expect(failureSounds(said(...lines.map(([, v]) => v)))).toEqual([]);
    }
  });

  it("the rules know a failure sound", () => {
    const note = (freq: number, over: Partial<Note> = {}): Note => ({ type: "sine", freq, to: freq, first: true, loud: 0.1, ...over });
    const bad: [string, Partial<Heard>][] = [
      ["a buzzer", { notes: [note(440, { type: "sawtooth" })] }],
      ["a low tone", { notes: [note(120)] }],
      ["falling notes", { notes: [note(660), note(520, { first: false }), note(400, { first: false })] }],
      ["a note that slides down", { notes: [note(660, { to: 300 })] }],
      ["a loud tone", { notes: [note(660, { loud: 0.8 })] }],
      ["a recording", { clips: ["the recording buzz.mp3"] }],
      ["a word", { said: ["Notoʻgʻri!"] }],
    ];
    for (const [what, h] of bad) expect(failureSounds({ ...said(), ...h }), what).not.toEqual([]);
    expect(heardWrong({ ...said(), notes: [note(123)] })).toBe(true); // a sound the app has no name for is no praise
  });

  it("the games make no sound but through lib/audio.ts", () => {
    for (const dir of ["../features/activities/", "../features/play/"])
      for (const f of readdirSync(new URL(dir, import.meta.url)))
        if (/\.tsx?$/.test(f)) expect(readFileSync(new URL(dir + f, import.meta.url), "utf8"), f).not.toMatch(/AudioContext|new Audio\(|createOscillator|<audio|speechSynthesis|\.vibrate\(/);
  });
});
