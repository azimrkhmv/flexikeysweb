import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";

/** Fixed clock + English UI so seeded demo data and copy are the same on every run. */
export async function setup(page: Page, lang: "en" | "uz" | "ru" = "en") {
  await page.clock.setFixedTime(new Date("2026-09-29T10:00:00+05:00"));
  await page.addInitScript((l) => {
    if (!localStorage.getItem("fk_lang")) localStorage.setItem("fk_lang", JSON.stringify(l));
    if (!localStorage.getItem("fk_sample_videos")) localStorage.setItem("fk_sample_videos", "1"); // B236: "0" = as families see it
  }, lang);
}

/** The date of birth: its Day / Month / Year boxes (B60). */
export async function birthDate(page: Page, iso: string) {
  const [y, m, d] = iso.split("-");
  const box = page.getByRole("group", { name: "Date of birth" });
  await box.getByLabel("Day").fill(String(Number(d)));
  await box.getByLabel("Month").selectOption(String(Number(m)));
  await box.getByLabel("Year").fill(y);
}

const HOME = { Parent: "/parent", Therapist: "/therapist", Admin: "/admin", "Video reviewer": "/physio", Clinic: "/clinic" };

const DEMO = { Parent: "parent", Therapist: "therapist", Admin: "admin", "Video reviewer": "physio", Clinic: "clinic" };

/** Signs in with one of the seeded demo accounts: the address /login?demo=… does it at once. */
export async function loginAs(page: Page, role: keyof typeof HOME) {
  await page.goto(`/login?demo=${DEMO[role]}`);
  await expect(page).toHaveURL(new RegExp(HOME[role]));
}

// Parent gate labels + number words per child UI language (the question is written in words for pre-readers).
const GATE = {
  en: { pause: "Pause", exit: "For grown-ups", hold: "Press and hold for 2 seconds", q: /^How much is (\S+) plus (\S+)\?/, nums: { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 } as Record<string, number> },
  uz: { pause: "Pauza", exit: "Kattalar uchun", hold: "2 soniya bosib turing", q: /^(\S+) qoʻshuv (\S+) necha/, nums: { uch: 3, "toʻrt": 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, "toʻqqiz": 9 } as Record<string, number> },
};

/**
 * Child mode ignores a second press that comes too soon after the last one (up to 600 ms, so a tremor cannot
 * double-select). Tests press like a person: wait that long first.
 */
export async function childPress(target: Locator, waitMs = 650) {
  await target.page().waitForTimeout(waitMs);
  await target.press("Enter");
}

/** Leaves child mode the only allowed way: Pause → For grown-ups → hold 2 s → answer the sum. */
export async function exitThroughGate(page: Page, lang: "en" | "uz") {
  const g = GATE[lang];
  await childPress(page.getByRole("button", { name: g.pause }));
  await childPress(page.getByRole("button", { name: g.exit }));
  await page.getByRole("button", { name: g.hold }).focus();
  await page.keyboard.down("Enter");
  await page.waitForTimeout(2200);
  await page.keyboard.up("Enter");
  const question = page.getByRole("dialog").locator("p").first();
  const [, a, b] = (await question.innerText()).match(g.q)!;
  await page.getByRole("button", { name: String(g.nums[a] + g.nums[b]), exact: true }).click();
}

/** PRD §36.7: no serious or critical axe findings on the current screen. */
export async function expectNoA11yIssues(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${where} ${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

/** A 16 x 9 one-colour JPEG: a video's picture in the tests. */
export const TINY_JPEG = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAJABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCrRRRXvngn/9k=";
