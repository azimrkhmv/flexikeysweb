import { expect, test, type Page } from "@playwright/test";
import { birthDate, fromServer, newPhone, pick, signUp } from "./helpers";

// IQ4: the CEO's questionnaire against the real server, with a doctor's document uploaded to storage: the full
// questionnaire, step by step (the other live tests take the quick start, B130).

/** Next (or "Make the plan"); every required question still open gets "Not sure", then again, until the step changes. */
async function notSureToTheRest(page: Page) {
  const h1 = page.locator("h1");
  const before = await h1.innerText();
  if (/^Making /.test(before)) return expect(h1).not.toHaveText(before, { timeout: 20_000 }); // the plan is being made (B169)
  const go = page.getByRole("button", { name: /^(Next|Make the plan)$/ });
  await go.click();
  const marked = page.locator("[id^=q-]").filter({ hasText: "Please answer this question" });
  await expect(h1.filter({ hasNotText: before }).or(marked.first())).toBeVisible();
  if (await h1.filter({ hasNotText: before }).count()) return;
  const open = marked.filter({ hasText: "Not sure" });
  while (await open.count()) await open.first().getByText("Not sure", { exact: true }).first().click();
  // The Quick check rows have no "Not sure": their first option (B76).
  for (const id of await marked.evaluateAll((els) => els.map((e) => e.id))) {
    const q = page.locator(`[id="${id}"]`);
    if ((await q.locator("input:checked").count()) === 0) await q.locator("label:has(input)").first().click();
  }
  await go.click();
  await expect(h1).not.toHaveText(before);
}

test("a parent answers the new questionnaire on the server and gets a plan", async ({ page }) => {
  test.setTimeout(120_000);
  await signUp(page, newPhone("97"));
  expect((await fromServer(page, "/intake/questionnaire")).active).toBe("2026-10-16"); // the server's default

  await page.goto("/parent/children/new");
  await expect(page.getByRole("heading", { level: 1, name: "About your child and family" })).toBeVisible();
  await page.getByLabel(/What is your child's name/).fill("Malika");
  await birthDate(page, "2019-05-01");
  await pick(page, "Boy or girl?", "Girl");
  await page.getByLabel("Height (cm)").fill("110"); // B60: required, no "Not sure"
  await page.getByLabel("Weight (kg)").fill("18");
  await pick(page, "Who is filling this in?", "Mother");
  await pick(page, /^Languages you speak with your child at home/, "Uzbek");
  await pick(page, "How many adults can help with exercises at home?", "Only me");
  await notSureToTheRest(page);
  await expect(page).toHaveURL(/child=/);
  const childId = new URL(page.url()).searchParams.get("child")!;

  await page.getByRole("button", { name: "I agree — continue" }).click();
  await pick(page, /given your child a diagnosis/, "Cerebral palsy");
  await pick(page, /Which parts of the body are affected/, "Left arm"); // B61: no "Not sure"
  await page.getByRole("button", { name: "Add more details (optional)" }).click(); // the doctor's letter is optional (folded)
  await page.locator("#q-B13 input[type=file]").setInputFiles({ name: "letter.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n") });
  await expect(page.locator("#q-B13 li")).toHaveCount(1);
  await notSureToTheRest(page);

  const ready = page.getByRole("heading", { name: "Malika's plan is ready" });
  for (let n = 0; n < 20 && !(await ready.isVisible()); n++) await notSureToTheRest(page);
  await expect(ready).toBeVisible();

  const round = await fromServer(page, `/children/${childId}/intake/1`);
  expect(round.questionnaire).toBe("2026-10-16");
  expect(round.answers.B1).toEqual(["cp"]);
  expect(round.answers.B13[0]).toMatch(new RegExp(`^children/${childId}/intake/`));
  expect(round.completedAt).not.toBeNull();
  expect((await fromServer(page, `/children/${childId}/plan`)).days.length).toBeGreaterThan(0);
});
