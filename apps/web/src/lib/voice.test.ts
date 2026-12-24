import { existsSync, readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { failureSounds } from "../../e2e/noFailure";
import { AAC_CARDS } from "@/content/aac";
import { LEVELS } from "@/content/levels";
import { showMe, showShape, SAY_TEXTS } from "@/content/sayTexts";
import { SHOP } from "@/content/shop";
import { SKILL_GAMES } from "@/content/skillGames";
import { STORIES } from "@/content/stories";
import { VOCAB } from "@/content/vocab";
import uz from "@/content/voice/uz.json";
import { makeRounds } from "@/lib/games";
import { parseGlyph } from "@/lib/games/glyph";
import { wordOf } from "@/lib/games/pools";
import { LAYOUTS } from "@/lib/keys";
import { areaMessages } from "@/messages";
import { findClips, UZ_SLOTS, voiceKey, type VoiceBook } from "./voice";

// B171: in Uzbek the games speak with our recordings. A new game or a changed text without a recording fails here,
// with the text that is missing.

const book = uz as VoiceBook;
const file = (name: string) => new URL(`../../public/audio/uz/${name}.mp3`, import.meta.url);
const uzText: Record<string, string> = Object.assign({}, ...Object.values(areaMessages as unknown as Record<string, Record<string, Record<string, string>>>).map((a) => a.uz ?? {}));
const say = (key: string, v: Record<string, string | number> = {}) => (uzText[key] ?? `no text ${key}`).replace(/\{(\w+)\}/g, (w, n) => String(v[n] ?? w));
const silent = (texts: (string | undefined)[]) => [...new Set(texts.filter((t) => !t || !findClips(t, book)))];

describe("the list of recordings", () => {
  it("writes one text one way", () => {
    expect(voiceKey(" Koʻz. ")).toBe("koʻz");
    expect(new Set(["ko'z", "Ko‘z!", "ko’z", "KOʻZ…"].map(voiceKey))).toEqual(new Set(["koʻz"]));
    expect(Object.keys(book).filter((k) => voiceKey(k) !== k)).toEqual([]);
  });

  it("has a file for each text, and no file without a text", () => {
    expect(Object.values(book).filter((n) => !existsSync(file(n)))).toEqual([]);
    expect(readdirSync(new URL(".", file("x"))).sort()).toEqual(Object.values(book).map((n) => `${n}.mp3`).sort());
  });

  it("puts a text together, or gives nothing: never half a sentence", () => {
    expect(findClips("Olma. Banan.", book)).toEqual([book.olma, book.banan]);
    expect(findClips("men xohlayman olma", book)).toEqual([book.men, book.xohlayman, book.olma]);
    expect(findClips("men xohlayman parovoz", book)).toBeNull();
    expect(findClips(" ", book)).toBeNull();
    expect(findClips("constructor", book)).toBeNull();
  });

  it("leaves the name and the price out", () => {
    expect(findClips(say("play.hello", { name: "Ali Vali" }), book)).toEqual([book["salom! keling, oʻynaymiz"]]);
    expect(findClips(say("act.skill.bazaar.change", { price: "3 000 soʻm", paid: "5 000 soʻm" }), book)).toEqual([book["narxiga va berilgan pulga qara. qaytim qancha"]]);
    expect(UZ_SLOTS.filter(([, recorded]) => !book[voiceKey(recorded)])).toEqual([]);
  });

  it("says no word of failure (rule 7)", () => {
    expect(failureSounds({ notes: [], clips: [], said: Object.keys(book) })).toEqual([]);
  });
});

describe("every Uzbek line of the games is recorded", () => {
  it("instructions, praise and Cloudy's words", () => {
    // Every key a game gives to its prompt, read from the code, and those the code puts together.
    const keys = new Set<string>();
    const dir = new URL("../features/activities/", import.meta.url);
    for (const f of readdirSync(dir)) if (/\.tsx$/.test(f)) for (const m of readFileSync(new URL(f, dir), "utf8").matchAll(/(?:prompt|say)(?::|=\{|=) ?(?:t\()([^\n]{0,160})/g)) for (const k of m[1].split(/ (?:stage|size|labels|speakKey|done)[:=]/)[0].matchAll(/"((?:act|warm)\.[\w.]+)"/g)) keys.add(k[1]);
    for (const k of Object.keys(uzText)) if (/^(?:play\.(?:praise|try)\.\d|act\.howto\.\w+\.\d|act\.skill\.(?:secret|switch)\.(?:color|shape|count|size|new|frame)|act\.skill\.grow\.(?!again|title)\w+|act\.skill\.cloudy\.(?:watch|pick|bunny|fox|cat)|act\.skill\.balance\.(?:heavy|light|heaviest|lightest|count)|warm\.(?:anywhere|star)|act\.type\.\w+)$/.test(k)) keys.add(k);
    for (const k of "play.celebrate play.levelDone play.bye play.break.title play.break.body play.offline play.map.sleeping play.skills.sleeping play.shop.got act.trace act.color act.dots act.skill.type.sentence act.skill.build act.skill.build.listen act.skill.more.more act.skill.more.less".split(" ")) keys.add(k);
    keys.delete("act.howto.title"); // only read: the steps of the example are said instead (kit.tsx HowTo)
    expect(keys.size).toBeGreaterThan(90);
    const x = { x: "Olma", n: 2, price: "3 000", paid: "5 000", word: "olma", name: "Ali", area: "Diqqat" };
    expect(silent([...keys].map((k) => say(k, x)))).toEqual([]);
    expect(silent([1, 2, 3, 4, 5].map((n) => say("act.skill.houses.ask", { n })))).toEqual([]);
    expect(silent([2, 3].flatMap((n) => [say("act.skill.nback.same.n", { n }), say("act.skill.nback.place.n", { n })]))).toEqual([]);
    expect(silent([`${say("play.break.title")}. ${say("play.break.body")}`, say("play.hello", x), say("play.shop.more", x), say("act.trace", { x: "" }), say("act.color", { x: "" })])).toEqual([]);
    const areas = Object.keys(uzText).filter((k) => k.startsWith("skill.area.")).map((k) => uzText[k]);
    expect(silent([...areas, areas.slice(0, 2).join(", ")].map((area) => say("play.trees.better", { area })))).toEqual([]);
    const secret = ["color", "shape", "count", "size"].map((r) => `${say("act.skill.secret.new")} ${say(`act.skill.secret.${r}`)}`);
    expect(silent(secret)).toEqual([]);
  });

  it("names, words, letters and stories", () => {
    expect(silent(LEVELS.map((l) => l.title.uz))).toEqual([]);
    expect(silent([...new Set(SKILL_GAMES.map((g) => `skill.game.${g.kind}`))].map((k) => say(k)))).toEqual([]);
    expect(silent(SHOP.map((s) => s.name.uz))).toEqual([]);
    expect(silent(Object.values(VOCAB).map((v) => v.word.uz))).toEqual([]);
    expect(silent(AAC_CARDS.map((c) => c.label.uz))).toEqual([]);
    expect(silent(LAYOUTS.uz.flat())).toEqual([]);
    expect(silent(STORIES.flatMap((s) => [...s.pages.map((p) => p.text.uz), ...s.questions.map((q) => q.prompt.uz)]))).toEqual([]);
    expect(silent(SAY_TEXTS.flatMap((s) => [s.text.uz, s.question.uz]))).toEqual([]);
    const own: string[] = [];
    for (const a of LEVELS.flatMap((l) => l.activities) as unknown as { kind: string; mode?: string; rounds?: { prompt: { uz: string } }[]; pages?: { text: { uz: string } }[]; question?: { prompt: { uz: string } }; words?: { uz: string[] }; sentences?: { uz: string[] } }[]) {
      if (a.kind === "scene") own.push(...a.rounds!.map((r) => r.prompt.uz));
      if (a.kind === "story") own.push(...a.pages!.map((p) => p.text.uz), ...(a.question ? [a.question.prompt.uz] : []));
      if (a.kind === "type" && a.mode !== "letter") own.push(...a.words!.uz);
      if (a.kind === "sentence") own.push(...a.sentences!.uz);
    }
    expect(silent(own)).toEqual([]);
  });

  it("what every step of every skill game says", { timeout: 60_000 }, () => {
    const missing = new Set<string>();
    const need = (t: string | undefined, why: string) => silent([t]).forEach((m) => missing.add(`${why}: ${m}`));
    for (const game of SKILL_GAMES) for (const st of game.steps) for (let seed = 0; seed < 10; seed++)
      for (const r of makeRounds(game.kind as never, st.settings as never, seed, "uz") as unknown as { seq: string[]; list: string[]; target: string; text: string; item: string; prompt: string; mode: string; answer: string; sound: string; questions: { prompt: { uz: string } }[] }[]) {
        const k = game.kind as string;
        if (k === "sequence") r.seq.forEach((i) => wordOf(i, "uz") && need(wordOf(i, "uz"), k));
        if (k === "shopping_list") need(r.list.map((i) => wordOf(i, "uz")).join(". "), k);
        if (k === "listen_pick") need(wordOf(r.target, "uz"), k);
        if (k === "type") need(r.text, k);
        if (k === "word_builder") need(VOCAB[r.item].word.uz, k);
        if (k === "rhyme") {
          const word = wordOf(r.prompt, "uz")!;
          need(word, k);
          need(r.mode === "drop" ? say("act.skill.rhyme.drop", { word, sound: r.sound }) : say("act.skill.rhyme", { word }), k);
        }
        if (k === "do_what_i_say" && r.mode === "where") need(showMe(VOCAB[r.answer].word.uz, "uz"), k);
        if (k === "do_what_i_say" && (r.mode === "color" || r.mode === "size")) {
          const g = parseGlyph(r.answer);
          need(showShape(g.shape as never, g.color, r.mode === "size" ? (g.size === 2 ? "big" : "small") : null, "uz"), k);
        }
        if (k === "story") r.questions.forEach((q) => need(q.prompt.uz, k));
      }
    expect([...missing]).toEqual([]);
  });
});

describe("speak", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A browser that writes down what it plays: recordings by file name, the device's voice by its text. */
  async function browser(voices: string[], offline = false) {
    const heard: string[] = [];
    let ends: (() => void)[] = [];
    class Ctx {
      state = "running";
      destination = {};
      decodeAudioData = async (x: unknown) => x;
      createBufferSource() {
        const src = { buffer: null as unknown, onended: () => {}, connect() {}, stop: () => src.onended(), start: () => { heard.push(`♪${src.buffer}`); ends.push(() => src.onended()); } };
        return src;
      }
    }
    vi.stubGlobal("AudioContext", Ctx);
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
    vi.stubGlobal("CustomEvent", class {});
    vi.stubGlobal("window", { speechSynthesis: { getVoices: () => voices.map((lang) => ({ lang, localService: true })), speak: (u: { text: string }) => heard.push(u.text), cancel() {} } });
    vi.stubGlobal("fetch", async (url: string) => (offline ? Promise.reject(new Error("offline")) : { ok: true, arrayBuffer: async () => url.replace("/audio/uz/", "").replace(".mp3", "") }));
    vi.resetModules();
    const audio = await import("./audio");
    const rest = () => new Promise((r) => setTimeout(r, 20));
    await import("@/content/voice/uz.json");
    return { audio, heard, rest, end: async () => { const e = ends; ends = []; e.forEach((f) => f()); await rest(); } };
  }

  it("plays the recording, not the device's voice", async () => {
    const { audio, heard, rest } = await browser(["uz", "ru"]);
    audio.speak("Olma", "uz");
    await rest();
    expect(heard).toEqual([`♪${book.olma}`]);
  });

  it("queues a word after its instruction, in any two languages", async () => {
    const { audio, heard, rest, end } = await browser(["ru"]);
    audio.speak("Tingla va top", "uz");
    audio.speak("яблоко", "ru", true);
    audio.speak("Banan", "uz", true);
    await rest();
    expect(heard).toEqual([`♪${book["tingla va top"]}`]);
    await end();
    expect(heard.slice(1)).toEqual(["яблоко", `♪${book.banan}`]);
  });

  it("a new line cuts off the old one and what waited behind it", async () => {
    const { audio, heard, rest, end } = await browser([]);
    audio.speak("Tingla va top", "uz");
    audio.speak("Olma", "uz", true);
    await rest();
    audio.speak("Barakalla!", "uz");
    await rest();
    await end();
    expect(heard).toEqual([`♪${book["tingla va top"]}`, `♪${book.barakalla}`]);
    audio.speak("Olma", "uz");
    audio.stopSpeech();
    await rest();
    expect(heard).toHaveLength(2);
  });

  it("falls back to the device: another language at once, a text without a recording, no connection", async () => {
    const a = await browser(["uz", "ru"]);
    a.audio.speak("яблоко", "ru");
    expect(a.heard).toEqual(["яблоко"]);
    a.audio.speak("Parovoz", "uz");
    await a.rest();
    expect(a.heard).toEqual(["яблоко", "Parovoz"]);
    const b = await browser(["uz"], true);
    b.audio.speak("Olma", "uz");
    await b.rest();
    expect(b.heard).toEqual(["Olma"]);
  });

  it("is silent when muted", async () => {
    const { audio, heard, rest } = await browser(["uz"]);
    audio.speak("Olma", "uz");
    audio.setMuted(true);
    audio.speak("Banan", "uz");
    await rest();
    expect(heard).toEqual([]);
  });
});
