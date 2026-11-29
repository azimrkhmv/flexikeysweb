import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { areaMessages } from "../../src/messages";
import type { Lang } from "../../src/lib/translate";

// B130 (founders' test, 29 Nov 2026, spec 5.1): what every journey checks, in the mock tests (e2e/journeys/) and the
// live ones (e2e-live/journeys.e2e.ts). A journey fails when the browser console has an error, a request answers
// 4xx/5xx (but 401 before signing in), a page shows "Nimadir xato ketdi" or "Bu qism hali serverga ulanmagan", a text
// key shows instead of its text, or a page is wider than the screen.

type Dict = Record<string, string>;
const DICT = Object.fromEntries(
  (["uz", "ru", "en"] as const).map((l) => [l, Object.assign({}, ...Object.values(areaMessages).map((a) => (a as Record<Lang, Dict>)[l]))]),
) as Record<Lang, Dict>;
/** The site's own text for a key, as the page shows it ({name} filled in). */
export function T(key: string, vars: Record<string, string | number> = {}, lang: Lang = "uz"): string {
  const s = DICT[lang][key] ?? DICT.en[key];
  if (s === undefined) throw new Error(`no text ${key}`);
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
/** The same text as a pattern, with any {name} matching anything. */
export const Tx = (key: string, lang: Lang = "uz") =>
  new RegExp(`^${T(key, {}, lang).replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\\?\{\w+\\?\}/g, ".+")}$`);

const PREFIXES = new Set(Object.keys(DICT.en).map((k) => k.split(".")[0]));
const TLD = /\.(uz|org|com|ru|me|io|app|net|dev)$/;
const ERRORS = (["uz", "ru", "en"] as const).flatMap((l) => [T("err.generic", {}, l), T("err.not_available", {}, l)]);

/** The visible page: no error text, no text key, nothing past the right edge. */
export async function look(page: Page, where = page.url()) {
  const { text, over } = await page.evaluate(() => ({
    text: document.body.innerText,
    over: document.documentElement.scrollWidth - window.innerWidth,
  }));
  for (const e of ERRORS) expect(text, `${where}: error text`).not.toContain(e);
  const keys = [...text.matchAll(/(?<![@\w./-])([a-z][a-zA-Z0-9]*)\.([a-zA-Z][\w]*)(?:\.[\w]+)*(?![\w@/-])/g)]
    .map((m) => m[0])
    .filter((k) => PREFIXES.has(k.split(".")[0]) && !TLD.test(k));
  expect(keys, `${where}: text keys on the page`).toEqual([]);
  expect(over, `${where}: wider than the screen by ${over}px`).toBeLessThanOrEqual(0);
}

const PUBLIC = /^\/(?:$|uz|ru|en|login|signup|demo|pricing|privacy|terms)(?:[/?#]|$)/;

/** `test` for journeys: console and network checks for the whole journey; `look` on each page (`visit`) and at the end. */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => {
        if (m.type() !== "error") return;
        if (/Failed to load resource/.test(m.text())) return; // the response itself is checked below
        problems.push(`console: ${m.text().slice(0, 300)}`);
      });
      page.on("pageerror", (e) => problems.push(`page error: ${e.message.slice(0, 300)}`));
      page.on("response", (r) => {
        const s = r.status();
        if (s < 400) return;
        // 401 is only "not signed in yet": allowed on the public pages before signing in.
        const from = new URL(r.frame().url() || "http://x/").pathname;
        if (s === 401 && PUBLIC.test(from)) return;
        problems.push(`${s} ${r.request().method()} ${r.url()} (on ${from})`);
      });
      await use();
      if (!page.isClosed()) await look(page, `end: ${page.url()}`);
      expect(problems, "console errors and failed requests").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** A plain press for child screens: child mode ignores a second press within 600 ms (tremor). */
export async function childPress(target: Locator, waitMs = 650) {
  await target.page().waitForTimeout(waitMs);
  await target.press("Enter");
}

/** Goes to a page and looks at it. */
export async function visit(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await look(page, path);
}
