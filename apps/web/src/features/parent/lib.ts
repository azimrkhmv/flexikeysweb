import { aacCard } from "@/content/aac";
import type { Lang } from "@/lib/i18n";
import { appSaveFile } from "@/lib/nativeApp";
import type { AacCustomCard, AdaptiveProfile } from "@/lib/types";

// Small, impure-free-in-render helpers for the parent area (dates live here, not in components).

export const AVATARS = ["🦊", "🐰", "🐻", "🐼", "🐯", "🦁", "🐨", "🐸", "🐵", "🦉", "🐧", "🐢", "🦋", "🐳", "🦄", "🐞"];
export const BIRTH_YEARS = Array.from({ length: 11 }, (_, i) => 2024 - i);

export const age = (birthYear: number) => new Date().getFullYear() - birthYear;
/** "learns Uzbek" under a child's name. Russian writes a language with a small letter inside a sentence. */
export function learns(learning: Lang, lang: Lang, t: (k: string, v?: Record<string, string | number>) => string) {
  const name = t(`lang.${learning}`);
  return t("parent.home.learns", { lang: lang === "ru" ? name.toLowerCase() : name });
}
export const sinceIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export function aacLabel(custom: readonly AacCustomCard[], cardId: string, lang: Lang) {
  return aacCard(cardId, lang, custom)?.label ?? cardId;
}

/** Plain-language lines describing the current adaptive profile (observe only). */
export function profileLines(p: AdaptiveProfile, t: (k: string, v?: Record<string, string | number>) => string) {
  const pct = (x: number) => Math.round((x - 1) * 100);
  return [
    pct(p.keyScale) > 0 ? t("parent.profile.keysBigger", { pct: pct(p.keyScale) }) : t("parent.profile.keysStandard"),
    t("parent.profile.spacing", { px: p.spacing }),
    p.dwellMs > 0 ? t("parent.profile.hold", { s: (p.dwellMs / 1000).toFixed(2) }) : t("parent.profile.tap"),
    t(`parent.profile.hint${p.hintLevel}`),
    t("parent.profile.choices", { n: p.optionCount }),
    pct(p.targetScale) > 0 ? t("parent.profile.picturesBigger", { pct: pct(p.targetScale) }) : t("parent.profile.picturesStandard"),
    t("parent.profile.break", { n: p.breakAfterMin }),
  ];
}

/** Saves `data` as a JSON file. In the Android app the phone asks the parent where (B213). */
export async function download(filename: string, data: unknown): Promise<void> {
  const type = "application/json";
  const text = JSON.stringify(data, null, 2);
  const inApp = appSaveFile();
  if (inApp) return void (await inApp.save({ name: filename, type, text }));
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
