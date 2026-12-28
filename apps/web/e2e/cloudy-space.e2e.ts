import { expect, test, type Page } from "@playwright/test";
import { loginAs, setup } from "./helpers";

// B129 (founders' test, 29 Nov 2026): Cloudy never covers text, buttons or cards on a parent page, and the
// "Cloudy moves" switch is never cut off, on a 360 px phone and a 1366 px laptop.

const PAGES = ["/parent", "/parent/week", "/parent/plan", "/parent/games", "/parent/levels", "/parent/exercises", "/parent/more", "/parent/account"];
const CONTENT = "a,button,input,select,textarea,label,p,h1,h2,h3,h4,li,img,video,[role=alert],.fk-card,.fk-btn,.fk-btn-2";

/** Where Cloudy is drawn clear (not misty behind content, B148), the content under five points of his body; "" when none. */
const overlap = (page: Page) =>
  page.evaluate((content) => {
    const c = document.querySelector<HTMLElement>(".fk-cloudy");
    if (!c || c.dataset.misty !== undefined) return "";
    if (getComputedStyle(c).opacity === "0") return "gone"; // B148: he is never invisible
    const r = c.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.55], [0.25, 0.35], [0.75, 0.35], [0.25, 0.8], [0.75, 0.8]]) {
      const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
      const el = hit?.closest(content);
      if (el && !hit!.closest(".fk-bubble")) return `${el.tagName.toLowerCase()} ${(el.textContent ?? "").trim().slice(0, 40)}`;
    }
    return "";
  }, CONTENT);

test("the Cloudy moves switch is whole at every width, in the longest words (uz)", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent"); // the demo's sign-in buttons are in English; then the pages switch to Uzbek
  await page.evaluate(() => localStorage.setItem("fk_lang", JSON.stringify("uz")));
  for (const w of [360, 400, 430, 480, 600, 640, 768, 900, 1024, 1180, 1366]) {
    await page.setViewportSize({ width: w, height: 760 });
    await page.goto("/parent");
    const header = page.getByRole("banner");
    const sw = header.getByRole("button", { name: /Cloudy harakatlanadi/ });
    await expect(sw).toBeVisible();
    const fits = await sw.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const h = b.closest("header")!;
      return r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1 && h.scrollWidth <= h.clientWidth + 1;
    });
    expect(fits, `${w} px`).toBe(true);
  }
});

for (const [w, h] of [[360, 800], [1366, 768]]) {
  test(`at ${w} px Cloudy never covers content and his switch is whole`, { tag: "@desktop" }, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await setup(page);
    await loginAs(page, "Parent");
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator(".fk-cloudy")).toHaveCount(1);
      const sw = page.getByRole("banner").getByRole("button", { name: /Cloudy moves/ });
      await expect(sw).toBeVisible();
      const box = (await sw.boundingBox())!;
      expect(box.x >= 0 && box.x + box.width <= w, `${path}: switch inside the screen`).toBe(true);
      // Not clipped by the header either: the header's row fits.
      expect(await page.locator("header").first().evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${path}: header fits`).toBe(true);
      for (let k = 0; k < 14; k++) {
        await page.waitForTimeout(350);
        expect(await overlap(page), `${path}: Cloudy over content`).toBe("");
      }
    }
  });
}
