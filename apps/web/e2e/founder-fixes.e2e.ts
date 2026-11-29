import { expect, test } from "@playwright/test";
import { setup } from "./helpers";

// Bugs the B130 journeys found (founders' test, 29 Nov 2026), each with its own test here.

test("B133: the pricing page shows the 299 000 / 3 months offer above Free and Pro", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/pricing");
  const offer = page.locator("main").getByText(/299[\s  ]000/).first();
  await expect(offer).toBeVisible();
  await expect(page.getByRole("heading", { name: "Our offer" })).toBeVisible();
  await expect(page.getByText(/The first 30 days are free, then 299.000 so.m for 3 months/).first()).toBeVisible();
  await expect(page.getByText(/49[\s  ]000/).first()).toBeVisible(); // Pro is still there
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
