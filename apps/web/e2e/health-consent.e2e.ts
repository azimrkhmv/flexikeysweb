import { expect, test, type Page } from "@playwright/test";
import { loginAs, setup } from "./helpers";

// B186: taking the health consent back deletes the health answers for good, so it asks first. Given again, a card leads
// straight to the health questions; until they are answered the plan has games only, and nobody is sent to a doctor.

const DRAFT = "fk-q-draft:ch_ali";
const db = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("fk_db_v1")!));
const healthAnswers = async (page: Page) => (await db(page)).intakeAnswers.filter((a: { childId: string; questionId: string }) => a.childId === "ch_ali" && /^P(9|1[0-7])(_|$)/.test(a.questionId)).length;

test("the health consent asks before it deletes the answers, and they can be given again", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ P5: "sit", P9: "no", B6: "yes" })), DRAFT);
  await page.goto("/parent/child/ch_ali#privacy");
  await page.reload();
  const health = page.getByRole("switch", { name: /^Health:/ });
  await expect(health).toBeChecked();
  expect(await healthAnswers(page)).toBeGreaterThan(0);

  // Cancel and Escape change nothing.
  await health.click();
  const ask = page.getByRole("dialog", { name: "Are you sure?" });
  await expect(ask).toContainText("deleted for good");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toBeHidden();
  await health.click();
  await page.keyboard.press("Escape");
  await expect(ask).toBeHidden();
  await expect(health).toBeChecked();
  expect(await healthAnswers(page)).toBeGreaterThan(0);

  await health.click();
  await ask.getByRole("button", { name: "Delete the health answers" }).click();
  await expect(ask).toBeHidden();
  await expect(health).not.toBeChecked();
  expect(await healthAnswers(page)).toBe(0);
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), DRAFT)).toEqual({ P5: "sit" }); // this phone too
  const card = page.getByText("Answer the health questions again", { exact: true });
  await expect(card).toHaveCount(0); // not before the parent agrees again

  await health.click(); // giving it needs no window
  await expect(health).toBeChecked();
  await expect(ask).toBeHidden();
  await expect(card).toBeVisible();

  await page.getByRole("tab", { name: "Plan" }).click();
  await expect(card).toBeVisible();
  await expect(page.getByText("until you answer the health questions again")).toBeVisible();
  await expect(page.getByText("Please see your doctor")).toHaveCount(0);
  await page.getByRole("link", { name: "Continue" }).first().click();
  await expect(page).toHaveURL(/children\/new\?child=ch_ali&at=health/);
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
});
