import { expect, test, type Page } from "@playwright/test";
import { loginAs, setup } from "./helpers";

// B27: the owner invites a second adult by email; the helper accepts and sees the child, but never the consent,
// sharing, delete or pay buttons; the owner removes them and the child is gone from their list at once.

const HELPER = "helper@example.com";

async function signInWithEmail(page: Page, phone: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(phone);
  await page.getByRole("button", { name: "Send the code" }).click();
  const code = (await page.getByText(/Your code is \d{6}/).innerText()).match(/\d{6}/)![0];
  await page.getByLabel("Code from the email").fill(code);
  await page.getByRole("button", { name: "Continue" }).click();
}

test("a helper does daily use only, and removal cuts access", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/week"); // B233
  await page.getByLabel("Their email").fill(HELPER);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText("helper@example.com · waiting to accept")).toBeVisible();

  await signInWithEmail(page, HELPER); // a new number: the details step first
  await expect(page.getByRole("heading", { name: "A few details" })).toBeVisible();
  await page.getByLabel("City or region").selectOption("tashkent_city"); // B113: no region is preset
  await page.getByLabel("District").selectOption({ index: 1 });
  await page.getByText("I agree to the Privacy policy").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.goto("/parent");
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.locator("[data-go='ch_ali']").getByRole("link", { name: "Start the day" })).toBeVisible();
  await page.goto("/parent/child/ch_ali");
  await expect(page.getByRole("tab", { name: "Plan" })).toBeVisible();
  for (const owner of ["Sharing", "Settings", "Privacy"]) await expect(page.getByRole("tab", { name: owner })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Delete/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Pay|Upgrade/ })).toHaveCount(0);

  await loginAs(page, "Parent");
  await page.goto("/parent/week"); // B233
  await page.getByRole("button", { name: "Remove" }).click();
  await signInWithEmail(page, HELPER);
  await page.goto("/parent/child/ch_ali");
  await expect(page.getByText("Not found.")).toBeVisible();
});
