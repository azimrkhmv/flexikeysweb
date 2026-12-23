import { expect, test } from "@playwright/test";
import { childStep, fromServer, newPhone, signUp } from "./helpers";

// B22: Free and Pro against the server. Pro is free for a new family's first 14 days (B216, nothing to press),
// then a simulated payment keeps the family on Pro.

test("a new family has Pro for free, then a simulated payment keeps it", async ({ page }) => {
  test.setTimeout(120_000);
  await signUp(page, newPhone("93"));
  await childStep(page, "Aziz");
  await page.goto("/parent/billing");
  await expect(page.getByText(/Your family is trying Pro until/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Try Pro free/ })).toHaveCount(0); // once per family

  await page.getByRole("button", { name: "Pay for 3 months" }).click();
  await expect(page.getByText("Thank you. Your family has Pro.")).toBeVisible(); // a toast since B118
  await expect(page.getByText(/^Paid until/)).toBeVisible();
  const plan = await fromServer(page, "/family/plan");
  expect([plan.plan, plan.trial, !!plan.paidUntil]).toEqual(["pro", false, true]);
});
