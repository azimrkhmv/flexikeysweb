import { expect, test } from "@playwright/test";
import { loginAs, setup } from "./helpers";

// PRD §28 core E2E flows, run through the real UI (child input goes through <Target> and the physical keyboard).

test("therapist link: parent invites → therapist accepts → parent revokes → access stops", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_madina#privacy");
  await page.reload();
  await page.getByRole("switch", { name: "Specialists: allow sharing with a therapist that I invite" }).click();
  await page.getByRole("tab", { name: "Sharing" }).click();
  await page.getByLabel("Specialist's email").fill("therapist@demo.flexikeys.org"); // the demo therapist
  await page.getByRole("button", { name: "Invite" }).click();
  const code = (await page.getByRole("status").locator(".font-mono").innerText()).trim();
  expect(code).toMatch(/^[A-Z2-9]{6}$/);

  await loginAs(page, "Therapist");
  await page.getByLabel("Invite code from a parent").fill(code);
  await page.getByRole("button", { name: "Accept" }).last().click();
  await expect(page.getByRole("link", { name: /Madina/ })).toBeVisible();
  await page.goto("/therapist/child/ch_madina");
  await expect(page.getByRole("heading", { level: 1, name: "Madina" })).toBeVisible();

  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_madina#sharing");
  await page.reload();
  await page.getByRole("listitem").filter({ hasText: "Has access" }).getByRole("button", { name: "Stop access" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Stop access" }).click();
  await expect(page.getByText("Has access")).toHaveCount(0);

  await loginAs(page, "Therapist"); // FR-PAR-2: access stops immediately
  await page.goto("/therapist/child/ch_madina");
  await expect(page.getByText("Not found.")).toBeVisible();
});
