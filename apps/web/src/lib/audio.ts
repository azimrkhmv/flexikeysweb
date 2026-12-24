"use client";

import type { Lang } from "./i18n";
import { findClips, type VoiceBook } from "./voice";

// Uzbek is said by our own recordings (B171: public/audio/uz, listed in content/voice/uz.json), because almost no
// device has an Uzbek voice. Russian, English and a text without a recording use the device's own voice; only
// `localService` voices, so no text leaves the device.

const BCP: Record<Lang, string> = { uz: "uz", ru: "ru", en: "en" };
let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean) {
  muted = m;
  if (m) stopSpeech();
}

/** Call from the first user gesture (tap-to-start) — browsers block audio before it. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  window.speechSynthesis?.getVoices();
}

function voiceFor(lang: Lang) {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const local = voices.filter((v) => v.localService);
  return local.find((v) => v.lang.toLowerCase().startsWith(BCP[lang])) ?? null;
}

// Chrome fills getVoices() asynchronously: the first line (the greeting) used to be dropped. Hold the latest
// request until the voice list arrives.
let pending: (() => void) | null = null;
if (typeof window !== "undefined")
  window.speechSynthesis?.addEventListener?.("voiceschanged", () => {
    const run = pending;
    pending = null;
    run?.();
  });

/** Whether `lang` is heard here: recorded, or by a voice of this device; null while the voice list is still loading. */
export function hasVoice(lang: Lang): boolean | null {
  if (lang === "uz") return true; // recorded
  if (typeof window === "undefined" || !window.speechSynthesis) return false;
  if (!window.speechSynthesis.getVoices().length) return null;
  return voiceFor(lang) !== null;
}

/** Re-renders when the device's voice list changes (for `hasVoice`). */
export function subscribeVoices(cb: () => void) {
  window.speechSynthesis?.addEventListener?.("voiceschanged", cb);
  return () => window.speechSynthesis?.removeEventListener?.("voiceschanged", cb);
}

// ---------------------------------------------------------------- the recorded voice
let book: VoiceBook | null = null;
/** The list of recordings: loaded the first time Uzbek is said, so the parents' pages do not carry it. */
const loadBook = async () => (book ??= (await import("@/content/voice/uz.json")).default as VoiceBook);

/** Goes up when everything said so far must stop: a recording that was still loading then stays silent. */
let turn = 0;
/** The recordings that play or wait; null when there are none. */
let line: Promise<void> | null = null;
let playing: AudioBufferSourceNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();

function stopRecorded() {
  turn++;
  line = null;
  playing?.stop();
  playing = null;
}

function loadClip(name: string): Promise<AudioBuffer> {
  let b = buffers.get(name);
  if (!b) {
    b = fetch(`/audio/uz/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`voice ${r.status}`))))
      .then((x) => ctx!.decodeAudioData(x));
    buffers.set(name, b);
    b.catch(() => buffers.delete(name)); // offline for a moment: the next time it is asked for again
    if (buffers.size > 80) buffers.delete(buffers.keys().next().value!);
  }
  return b;
}

async function playRecorded(names: string[], mine: number) {
  ctx ??= new AudioContext();
  const clips = await Promise.all(names.map(loadClip));
  if (ctx.state !== "running") await ctx.resume();
  // A word after an instruction in another language: the device's voice finishes first.
  while (mine === turn && window.speechSynthesis?.speaking) await new Promise((r) => setTimeout(r, 80));
  for (const c of clips) {
    if (mine !== turn) return;
    const src = (playing = ctx.createBufferSource());
    src.buffer = c;
    src.connect(ctx.destination);
    await new Promise<void>((done) => {
      src.onended = () => done();
      src.start();
    });
  }
}

/** For the tests: what the recorded voice was asked to say (the device's voice is watched by itself). */
const announce = (text: string) => window.dispatchEvent?.(new CustomEvent("fk-voice", { detail: text }));

/** Whether `text` can be heard: all of it is recorded, or the device has a voice that says it. */
export function canSay(text: string, lang: Lang): boolean {
  if (lang === "uz" && (!book || findClips(text, book))) return true;
  return typeof window !== "undefined" && voiceFor(lang) !== null;
}

/** `queue`: play after what is already speaking instead of cutting it off (e.g. a word after its instruction). */
export function speak(text: string, lang: Lang, queue = false) {
  if (muted || typeof window === "undefined") return;
  if (!queue) stopRecorded();
  const known = lang === "uz" && book ? findClips(text, book) : null;
  if (!line && !known && (lang !== "uz" || book)) return speakOnDevice(text, lang, queue);
  if (!queue) {
    pending = null;
    window.speechSynthesis?.cancel();
    clip?.pause();
  }
  if (known) announce(text);
  const mine = turn;
  const before = line;
  const me = (async () => {
    await before;
    const names = known ?? (lang === "uz" ? findClips(text, await loadBook()) : null);
    if (mine !== turn) return;
    if (!names) return speakOnDevice(text, lang, true);
    if (!known) announce(text);
    await playRecorded(names, mine);
  })().catch(() => {
    if (mine === turn) speakOnDevice(text, lang, true); // no connection: the device's voice, if there is one
  });
  line = me;
  void me.then(() => {
    if (line === me) line = null;
  });
}

function speakOnDevice(text: string, lang: Lang, queue: boolean) {
  if (muted || !window.speechSynthesis) return;
  if (!window.speechSynthesis.getVoices().length) {
    pending = () => speakOnDevice(text, lang, queue);
    return;
  }
  const voice = voiceFor(lang);
  if (!voice) return; // no local voice for this language: stay silent rather than send text to a cloud voice
  if (!queue) window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.85;
  u.pitch = 1.1;
  window.speechSynthesis.speak(u);
}

export function stopSpeech() {
  if (typeof window === "undefined") return;
  pending = null;
  stopRecorded();
  window.speechSynthesis?.cancel();
  clip?.pause();
}

type Sfx = "tap" | "success" | "soft" | "chime" | "pop";

// Gentle sine tones. "soft" is the neutral miss sound — never a buzzer.
export const TONES: Record<Sfx, [number, number][]> = {
  tap: [[660, 0.06]],
  pop: [[880, 0.05], [1175, 0.07]],
  soft: [[392, 0.18]],
  success: [[523, 0.1], [659, 0.1], [784, 0.18]],
  chime: [[784, 0.12], [988, 0.12], [1175, 0.12], [1568, 0.3]],
};

export function sfx(kind: Sfx) {
  if (muted || !ctx) return;
  let t = ctx.currentTime;
  for (const [freq, dur] of TONES[kind]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    t += dur * 0.9;
  }
}

let clip: HTMLAudioElement | null = null;

/** Plays recorded clips (a parent's own voice on My Voice cards) one after another, instead of the synthetic voice. */
export function playClip(...urls: string[]) {
  if (typeof window === "undefined" || muted) return;
  stopRecorded();
  window.speechSynthesis?.cancel();
  clip?.pause();
  const next = (i: number) => {
    if (i >= urls.length) return;
    const a = (clip = new Audio(urls[i]));
    a.onended = () => clip === a && next(i + 1);
    void a.play().catch(() => {});
  };
  next(0);
}

