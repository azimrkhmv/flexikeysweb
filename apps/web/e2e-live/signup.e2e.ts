import { expect, test, type Page } from "@playwright/test";

// B3: sign-in and sign-up against the real server (apps/api). The email is simulated there: the code is shown on screen.

async function signIn(page: Page, phone: string) {
  await page.addInitScript(() => localStorage.setItem("fk_lang", JSON.stringify("en")));
  await page.goto("/login");
  const english = page.getByRole("button", { name: "English" });
  if (await english.isVisible()) await english.click();
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Demo accounts" })).toHaveCount(0); // B145: only in the demo
  await page.getByLabel("Email", { exact: true }).fill(phone);
  await page.getByRole("button", { name: "Send the code" }).click();
  const note = await page.getByText(/Your code is \d{6}/).innerText();
  return note.match(/\d{6}/)![0];
}

const me = (page: Page) =>
  page.evaluate(() => fetch("/api/v1/me", { headers: { "X-Auth-Transport": "cookie" } }).then((r) => r.json()));

test("a new parent signs up: email, code, then district and consent", async ({ page }) => {
  const phone = `t93${String(Date.now()).slice(-7)}@example.com`; // an email the server has never seen
  const code = await signIn(page, phone);
  await page.getByLabel("Code from the email").fill(code);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "A few details" })).toBeVisible();
  await page.getByLabel("Your name (optional)").fill("Dilnoza");
  await page.getByLabel("City or region").selectOption("tashkent_city");
  await page.getByLabel("City or region").selectOption("tashkent_city"); // B113: no region is preset
  await page.getByLabel("District").selectOption({ index: 1 });
  await page.getByText("I agree to the Privacy policy").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/parent$/); // B147: the welcome screen after sign-up

  const user = await me(page);
  expect(user).toMatchObject({ email: phone, role: "parent", name: "Dilnoza", needsSignup: false, region: "tashkent_city" });
});

test("a wrong code is refused with a clear message", async ({ page }) => {
  const code = await signIn(page, `t94${String(Date.now()).slice(-7)}@example.com`);
  await page.getByLabel("Code from the email").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("That code doesn't match. Check the email and try again.")).toBeVisible();
});
