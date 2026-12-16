import type { Page } from "@playwright/test";
import { inLang, QUESTIONNAIRE, type QQuestion } from "../../src/content/questionnaire";
import type { Lang } from "../../src/lib/translate";
import { expect, T } from "./guard";

// B130: the quick start (B103) answered in the page's own language, from the questionnaire content: each screen's
// questions are found by their text, and each answer is chosen by its option id (so the test needs no Uzbek words).

export type QuickAnswers = Record<string, string | string[]>;

/** A child the plan may give exercises (no doctor's hold). */
export const PLAIN: QuickAnswers = {
  A1: "Laylo",
  A2: "2019-05-01",
  A3: "girl",
  A7_langs: ["uzbek"],
  B1: ["developmental_delay"],
  B3_parts: ["none"],
  B6: "no",
  B8: "no",
  QC_move: "none",
  QC_hands: "some",
  QC_body: "none",
  QC_senses: "none",
  QC_talk: "some",
  QC_daily: "none",
  CP3: "no",
  C12: "no",
  E3: "never",
  E7: "no",
  E13: "no",
};
/** The same child with seizures that still happen: a doctor's hold, so games only (questionnaireBridge.ts). */
export const SEIZURES: QuickAnswers = { ...PLAIN, A1: "Bobur", A3: "boy", B6: "still" };

const QUICK = (QUESTIONNAIRE.questions as (QQuestion & { quick?: boolean })[]).filter((q) => q.quick);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function answer(page: Page, q: QQuestion, want: string | string[] | undefined, lang: Lang) {
  const text = inLang(q.text, lang);
  if (q.kind === "text") return page.getByLabel(new RegExp(`^${esc(text)}`)).fill(String(want ?? "Laylo"));
  if (q.kind === "date") {
    const [y, m, d] = String(want ?? "2019-05-01").split("-");
    const box = page.getByRole("group", { name: new RegExp(`^${esc(text)}`) });
    await box.getByLabel(T("intake.date.day", {}, lang)).fill(String(Number(d)));
    await box.getByLabel(T("intake.date.month", {}, lang)).selectOption(String(Number(m)));
    return box.getByLabel(T("intake.date.year", {}, lang)).fill(y);
  }
  const options = [want ?? (q.required ? q.options?.[0] : undefined)].flat().filter((o): o is string => !!o);
  for (const o of options) {
    const label = inLang(q.option_text ?? {}, lang, o);
    await page.locator(`label:has(input[name="${q.id}"])`).filter({ hasText: new RegExp(`^\\s*${esc(label)}\\s*$`) }).first().click();
  }
}

/** Answers every screen of the quick start until "the plan is ready" (or until the screen of question `stopAt`). */
export async function quickStart(page: Page, answers: QuickAnswers, lang: Lang = "uz", stopAt?: string) {
  const name = String(answers.A1);
  const ready = page.getByRole("heading", { name: T("intake.ready.title", { name }, lang) });
  for (let screen = 0; screen < 30; screen++) {
    if (await ready.isVisible()) return;
    const consent = page.getByRole("button", { name: T("intake.health.yes", {}, lang) });
    if (await consent.isVisible()) {
      if (stopAt === "health_consent") return;
      await consent.click();
      await expect(consent).toBeHidden({ timeout: 15_000 }); // the save (a server call in live mode), then the next screen
      continue;
    }
    const form = page.locator("main form").last();
    await expect(form).toBeVisible();
    const shown = await form.innerText();
    const stop = QUICK.find((q) => q.id === stopAt);
    if (stop && shown.includes(inLang(stop.text, lang))) return;
    for (const q of QUICK) if (shown.includes(inLang(q.text, lang))) await answer(page, q, answers[q.id], lang);
    const last = page.getByRole("button", { name: T("quick.finish", {}, lang) });
    const before = await form.innerText();
    await ((await last.isVisible()) ? last : form.getByRole("button", { name: T("intake.next", {}, lang), exact: true })).click();
    // The next screen (after the save: a server call in live mode), the plan, or an open question marked.
    const open = page.getByText(T("intake.answerThis", {}, lang));
    await expect
      .poll(
        async () =>
          (await ready.isVisible()) || (await open.isVisible()) || (await consent.isVisible()) || (await form.innerText({ timeout: 500 }).catch(() => "")) !== before,
        { timeout: 20_000 },
      )
      .toBe(true);
    await page.waitForTimeout(300); // the slide-in
    // After the last answer: "Making {name}'s plan…" until the plan is ready (B169).
    await expect(page.getByRole("heading", { name: T("intake.making", { name }, lang) })).toBeHidden({ timeout: 20_000 });
    if (await open.isVisible()) throw new Error(`screen ${screen}: a question is still open:\n${shown}`);
  }
  await expect(ready).toBeVisible();
}
