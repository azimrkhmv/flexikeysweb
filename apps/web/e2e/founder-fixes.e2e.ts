import { expect, test } from "@playwright/test";
import { inLang, Q_BY_ID } from "../src/content/questionnaire";
import { setup } from "./helpers";
import { answer, PLAIN, quickStart } from "./journeys/quick";

// Bugs the B130 journeys found (founders' test, 29 Nov 2026), each with its own test here.

test("no page lists the demo accounts; /login?demo signs in at once", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Send the code" })).toBeVisible();
  await expect(page.getByText("Demo accounts")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Log in: / })).toHaveCount(0);
  await page.goto("/login?demo");
  await expect(page).toHaveURL(/\/parent/);
  await expect(page.getByText("Demo accounts")).toHaveCount(0);
});

test("B133: the pricing page shows the 299 000 / 3 months offer above Free and Pro", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/pricing");
  const offer = page.locator("main").getByText(/299[\s  ]000/).first();
  await expect(offer).toBeVisible();
  await expect(page.getByRole("heading", { name: "Our offer" })).toBeVisible();
  await expect(page.getByText(/Pro is free for the first 14 days. After that it is 299.000 so.m for 3 months/).first()).toBeVisible();
  await expect(page.locator("main").getByText("for 3 months", { exact: true })).toBeVisible(); // the Pro card: the same price (Q18)
  await expect(page.getByText(/49\s?000/)).toHaveCount(0); // no monthly price any more
});

test("B134: the sign-up step's Terms and Privacy links load no page data that answers 404", { tag: "@desktop" }, async ({ page }) => {
  const bad: string[] = [];
  page.on("response", (r) => r.status() >= 400 && r.status() !== 401 && bad.push(`${r.status()} ${r.url()}`));
  await setup(page);
  await page.goto("/signup");
  await page.getByLabel("Email", { exact: true }).fill("t998935554134@example.com");
  await page.getByRole("button", { name: "Send the code" }).click();
  await page.getByLabel("Code from the email").fill((await page.getByText(/Your code is \d{6}/).innerText()).match(/\d{6}/)![0]);
  await page.getByRole("button", { name: "Continue" }).click();
  const terms = page.getByRole("link", { name: "Terms" });
  await expect(terms).toHaveAttribute("target", "_blank");
  await terms.hover(); // a next/link would prefetch here
  await page.getByRole("link", { name: "Privacy policy" }).first().hover();
  await page.waitForLoadState("networkidle");
  expect(bad).toEqual([]);
});

test("B135: offline in the quick start, Next waits, the answer is kept on the phone and saved when back", { tag: "@desktop" }, async ({ page, context }) => {
  test.setTimeout(90_000);
  await setup(page);
  await page.goto("/login?demo");
  await expect(page).toHaveURL(/\/parent/);
  await page.goto("/parent/children/new?quick=1&q=2026-10-16");
  await quickStart(page, { ...PLAIN, A1: "Nodira" }, "en", "B6");
  const id = new URL(page.url()).searchParams.get("child")!;
  const saved = () =>
    page.evaluate((kid) => (JSON.parse(localStorage.getItem("fk_db_v1")!).intakeAnswers as { childId: string; questionId: string }[]).some((a) => a.childId === kid && a.questionId === "B6"), id);
  await context.setOffline(true);
  await expect(page.getByText("You are offline").first()).toBeVisible();
  await answer(page, Q_BY_ID.B6, "no", "en");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForTimeout(500);
  await expect(page.getByText(inLang(Q_BY_ID.B6.text, "en"))).toBeVisible(); // Next waits
  expect(await saved()).toBe(false);
  expect(await page.evaluate((kid) => JSON.parse(localStorage.getItem(`fk-q-draft:${kid}`) ?? "{}").B6, id)).toBe("no");
  await context.setOffline(false);
  await expect(page.getByText("Back online").first()).toBeVisible();
  await expect.poll(saved).toBe(true);
});

test("B136: Finish the questions goes back into the quick start where the parent stopped", { tag: "@desktop" }, async ({ page }) => {
  test.setTimeout(90_000);
  await setup(page);
  await page.goto("/login?demo");
  await expect(page).toHaveURL(/\/parent/);
  await page.goto("/parent/children/new?quick=1&q=2026-10-16");
  await quickStart(page, { ...PLAIN, A1: "Shahlo" }, "en", "B6");
  const id = new URL(page.url()).searchParams.get("child")!;
  await page.goto(`/parent/child/${id}#plan`);
  await page.getByText("Finish the questions", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`child=${id}&quick=1`));
  await expect(page.getByText(inLang(Q_BY_ID.B6.text, "en"))).toBeVisible(); // the screen it stopped at
  // B258: the invitation on the home page counts the same screens and leads to the same place.
  const [, n, total] = (await page.getByText(/^Question \d+ of \d+$/).innerText()).match(/(\d+) of (\d+)/)!;
  await page.goto("/parent");
  const invite = page.locator(`[data-kid='${id}']`);
  await expect(invite).toContainText(`Questions left: ${Number(total) - Number(n) + 1}.`);
  await expect(invite.getByRole("link", { name: "Finish the questions" })).toHaveAttribute("href", `/parent/children/new?child=${id}&quick=1`);
});
