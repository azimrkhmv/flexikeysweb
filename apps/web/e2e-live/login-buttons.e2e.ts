import { expect, test } from "@playwright/test";

// B259: the words on the Telegram and Google buttons stay on one line on a small phone, in every language ("Войти через
// Telegram" broke in two). The demo has no such buttons, so this is a live test; the server's answer about them is ours.
for (const [lang, width] of [["uz", 320], ["ru", 320], ["en", 320], ["uz", 360], ["ru", 360], ["en", 360]] as const)
  test(`the sign-in buttons are one line each on a small phone: ${lang}, ${width} px`, async ({ page }) => {
    await page.route("**/api/v1/auth/methods", (r) => r.fulfill({ json: { email: true, telegram: true, google: true } }));
    await page.addInitScript((l) => localStorage.setItem("fk_lang", JSON.stringify(l)), lang);
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/login");
    for (const way of ["telegram", "google"]) {
      const button = page.locator(`a[href^="/api/v1/auth/${way}/start"]`);
      await expect(button).toBeVisible();
      const lines = await button.evaluate((a) => {
        const words = document.createRange();
        words.selectNodeContents([...a.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!);
        return new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size;
      });
      expect(lines, `${way} in ${lang}`).toBe(1);
    }
  });
