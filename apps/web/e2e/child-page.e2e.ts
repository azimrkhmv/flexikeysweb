import { expect, test } from "@playwright/test";
import { loginAs, setup } from "./helpers";

// B127: the child page opens for every child, whatever is still missing; no page-wide error.

const ERRORS = /Something went wrong|Nimadir xato ketdi|Что-то пошло не так|This part did not load/;

test("a child with a plan but no touch check gets a 'Finish the touch check' card", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_ali"); // Ali: plan made, the touch check never done
  await expect(page.getByText("Finish the touch check")).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "/play/check?child=ch_ali");
  await expect(page.getByText(ERRORS)).toHaveCount(0);
  await page.getByRole("button", { name: "Play now" }).click();
  await expect(page).toHaveURL(/\/play/);
  await expect(page.getByText(ERRORS)).toHaveCount(0);
});

test("a child with no plan yet opens without an error and offers to start", async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_madina"); // Madina: no questions answered, no plan, no touch check
  await expect(page.getByRole("heading", { name: "Madina" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Answer the questions" })).toHaveAttribute("href", "/parent/children/new?child=ch_madina");
  await expect(page.getByText("Finish the touch check")).toHaveCount(0); // one step at a time: questions first
  await expect(page.getByText(ERRORS)).toHaveCount(0);
  for (const tab of ["Progress", "Settings"]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByText(ERRORS)).toHaveCount(0);
  }
});
