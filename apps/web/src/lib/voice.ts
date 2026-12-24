// Which recordings say a text (B171). The recordings are in public/audio/uz, their list in content/voice/uz.json:
// the text as `voiceKey` writes it → the file name. lib/audio.ts plays them.

/** Recorded text → file name without ".mp3". */
export type VoiceBook = Record<string, string>;

/** One way to write a text: small letters, one kind of apostrophe, no marks at the end. */
export const voiceKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ʻʼ'’‘`]/g, "ʻ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\s.,!?…;:]+$/, "");

/**
 * Lines with a name, a word or a number in them are recorded once, without it: the screen shows the rest (a child's
 * name never becomes a recording). Left: the app's text, `{x}` stands for anything. Right: what was recorded.
 */
export const UZ_SLOTS: [text: string, recorded: string][] = [
  ["Salom, {x}! Keling, oʻynaymiz.", "Salom! Keling, oʻynaymiz."],
  ["Oʻynab yana {x} tanga yigʻ", "Oʻynab, yana tanga yigʻ."],
  ["Barakalla! {x} boʻyicha yaxshiroq boʻlding!", "Barakalla!"], // more than one area at once
  ["ni nuqtalar boʻylab chiz", "Nuqtalar boʻylab chiz."], // the word itself follows
  ["{x} ni nuqtalar boʻylab chiz", "Nuqtalar boʻylab chiz."],
  ["ni boʻya", "Rasmni boʻya."],
  ["{x} ni boʻya", "Rasmni boʻya."],
  ["Tomchilarni tartib bilan bos: 1, 2, 3…", "Tomchilarni tartib bilan bos: bir, ikki, uch…"],
  ["Bu 2 ta oldingi rasm bilan bir xilmi?", "Bu ikkita oldingi rasm bilan bir xilmi?"],
  ["Bu 3 ta oldingi rasm bilan bir xilmi?", "Bu uchta oldingi rasm bilan bir xilmi?"],
  ["U 2 ta oldingi rasm bilan bir joydami?", "U ikkita oldingi rasm bilan bir joydami?"],
  ["U 3 ta oldingi rasm bilan bir joydami?", "U uchta oldingi rasm bilan bir joydami?"],
  ["1-uyda kim yashaydi?", "Birinchi uyda kim yashaydi?"],
  ["2-uyda kim yashaydi?", "Ikkinchi uyda kim yashaydi?"],
  ["3-uyda kim yashaydi?", "Uchinchi uyda kim yashaydi?"],
  ["4-uyda kim yashaydi?", "Toʻrtinchi uyda kim yashaydi?"],
  ["5-uyda kim yashaydi?", "Beshinchi uyda kim yashaydi?"],
  ["{x} chiziqning qayerida?", "Bu son chiziqning qayerida?"],
  ["Narxi {x}. Qaysi kupyura bilan toʻlaysan?", "Narxiga qara. Qaysi kupyura bilan toʻlaysan?"],
  ["Narxi {x}. Toʻlash uchun pullarni tanla.", "Narxiga qara. Toʻlash uchun pullarni tanla."],
  ["Narxi {x}. Sen {x} berding. Qaytim qancha?", "Narxiga va berilgan pulga qara. Qaytim qancha?"],
  ["Qaysi soʻz {x} soʻziga oʻxshab eshitiladi?", "Qaysi soʻz bunga oʻxshab eshitiladi?"],
];
const slots = UZ_SLOTS.map(([text, recorded]) => {
  const parts = voiceKey(text).split("{x}").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return [new RegExp(`^${parts.join(".+")}$`), voiceKey(recorded)] as const;
});

/**
 * The files that say `text`, in order; null when a part of it has no recording (never half a sentence). A text of
 * several lines ("Olma. Banan.", a sentence of My Voice cards) is put together from the longest lines that fit.
 */
export function findClips(text: string, book: VoiceBook): string[] | null {
  const whole = voiceKey(text);
  if (!whole) return null;
  const of = (key: string) => (Object.hasOwn(book, key) ? book[key] : undefined);
  const one = of(whole) ?? of(slots.find(([re]) => re.test(whole))?.[1] ?? "");
  if (one) return [one];
  const words = whole.split(" ");
  const out: string[] = [];
  for (let i = 0; i < words.length; ) {
    let end = words.length;
    while (end > i && !of(voiceKey(words.slice(i, end).join(" ")))) end--;
    if (end === i) return null;
    out.push(of(voiceKey(words.slice(i, end).join(" ")))!);
    i = end;
  }
  return out;
}
