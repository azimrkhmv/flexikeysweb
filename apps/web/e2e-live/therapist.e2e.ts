import { expect, test } from "@playwright/test";
import { childStep, childWithPlan, newPhone, signUp, onFreePro } from "./helpers";

// B26: the parent invites a therapist (the invite link, B30); the therapist signs in through it and changes a
// restriction and the goals; the parent's plan changes, and the parent sees who changed it.

test("a therapist's change in the browser changes the parent's plan", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const therapistPhone = `t93${String(Date.now()).slice(-7)}@example.com`;

  await signUp(page, newPhone("98"));
  await onFreePro(page); // sharing is Pro (A7.2)
  const child = await childWithPlan(page, "Aziz");
  await page.goto(`/parent/child/${child}`); // B233: the ready screen starts the day
  await expect(page.getByRole("heading", { name: "Why this plan" })).toBeVisible();
  const planPage = page.url();
  // The parent invites the therapist (B30: the invite code / link from the child's Sharing tab).
  await page.goto(`/parent/child/${child}#privacy`);
  await page.reload();
  await page.getByRole("switch", { name: "Specialists: allow sharing with a therapist that I invite" }).click();
  await page.getByRole("tab", { name: "Sharing" }).click();
  await page.getByRole("button", { name: "Invite" }).click();
  const code = (await page.getByRole("status").locator(".font-mono").innerText()).trim();

  // The therapist, on another device: a new email signs in through the link and lands on the shared child.
  const other = await browser.newContext();
  const th = await other.newPage();
  await th.addInitScript(() => localStorage.setItem("fk_lang", JSON.stringify("en")));
  await th.goto(`/login?invite=${encodeURIComponent(code)}`);
  const english = th.getByRole("button", { name: "English" });
  if (await english.isVisible()) await english.click();
  await th.getByLabel("Email", { exact: true }).fill(therapistPhone);
  await th.getByRole("button", { name: "Send the code" }).click();
  await th.getByLabel("Code from the email").fill((await th.getByText(/Your code is \d{6}/).innerText()).match(/\d{6}/)![0]);
  await th.getByRole("button", { name: "Continue" }).click();
  await expect(th).toHaveURL(/\/therapist/);
  await expect(th.getByRole("link", { name: /Aziz/ })).toBeVisible();  await th.getByLabel("Your name").fill("Dilnoza Karimova");
  await th.getByLabel("Profession").selectOption("physio");
  await th.getByLabel("Workplace").fill("Clinic 1");
  await th.getByRole("button", { name: "Save" }).click();
  await expect(th.getByText("Physiotherapist / LFK specialist · Clinic 1")).toBeVisible();

  await th.goto(`/therapist/child/${child}`);
  await expect(th.getByRole("heading", { name: "Why this plan" })).toBeVisible(); // B58, from the server
  await expect(th.getByText("The fixed rules chose these items")).toBeVisible();
  await th.getByLabel("Gross motor level (GMFCS)").selectOption("1");
  await th.getByLabel("Hand use level (MACS)").selectOption("2");
  await th.getByRole("checkbox", { name: "No lying on the stomach" }).check();
  await th.getByRole("checkbox", { name: "Use hands better" }).check();
  await th.locator("form:has([data-question])").getByRole("button", { name: "Save" }).click();
  await expect(th.getByText("Saved. The plan was updated.")).toBeVisible();
  await other.close();

  await page.goto(planPage);
  await expect(page.getByText("It works on what you chose: use hands better.")).toBeVisible();
  const card = page.getByRole("heading", { name: "From Aziz's therapist" }).locator("..");
  await expect(card.getByText("No lying on the stomach")).toBeVisible();
  await expect(card.getByText("Updated by Dilnoza Karimova, Physiotherapist / LFK specialist").first()).toBeVisible();
});

// B30: the parent's invite link; a new number opens it, signs in, and lands on the shared child.
test("a therapist link signs a new number straight into the share", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signUp(page, newPhone("98"));
  await onFreePro(page); // sharing is Pro (A7.2)
  const child = await childStep(page, "Lola");
  await page.goto(`/parent/child/${child}#privacy`);
  await page.reload();
  await page.getByRole("switch", { name: "Specialists: allow sharing with a therapist that I invite" }).click();
  await page.getByRole("tab", { name: "Sharing" }).click();
  await page.getByRole("button", { name: "Invite" }).click();
  const code = (await page.getByRole("status").locator(".font-mono").innerText()).trim();

  const other = await browser.newContext();
  const th = await other.newPage();
  await th.addInitScript(() => localStorage.setItem("fk_lang", JSON.stringify("en")));
  await th.goto(`/login?invite=${encodeURIComponent(code)}`);
  const english = th.getByRole("button", { name: "English" });
  if (await english.isVisible()) await english.click();
  await th.getByLabel("Email", { exact: true }).fill(`t93${String(Date.now()).slice(-7)}@example.com`);
  await th.getByRole("button", { name: "Send the code" }).click();
  const sms = (await th.getByText(/Your code is \d{6}/).innerText()).match(/\d{6}/)![0];
  await th.getByLabel("Code from the email").fill(sms);
  await th.getByRole("button", { name: "Continue" }).click();
  await expect(th).toHaveURL(/\/therapist/);
  await expect(th.getByRole("link", { name: /Lola/ })).toBeVisible();
  await other.close();
});
