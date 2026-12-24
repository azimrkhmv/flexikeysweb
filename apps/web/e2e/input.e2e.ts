import { expect, test, type Page } from "@playwright/test";
import { setup } from "./helpers";

// B13: every game gets its input through the shared input layer — hold-to-choose and switch scanning work in each
// one. A short touch under the hold time is an access event (accidental tap), never a choice.

const KINDS = [
  "find_same", "listen_pick", "count", "sort", "sequence", "missing", "light_path", "path", "scene", "puzzle", "type",
  "sentence", "story", "trace", "dots", "color", "maze", "paint",
];

const input = (page: Page) => page.evaluate(() => window.fkInput ?? { accepts: [], events: [] });

for (const kind of KINDS) {
  test(`${kind}: switch scanning moves with Space and chooses with Enter`, { tag: "@desktop" }, async ({ page }) => {
    await setup(page);
    await page.goto(`/demo?access=scan&kind=${kind}`);
    await expect(page.locator("[data-fk-target]:not([disabled]):not([data-scan-skip])").first()).toBeVisible();
    const active = page.locator("[data-scan-active]");
    await expect(active).toHaveCount(1); // also when the picture loads after the first highlight
    const first = await active.getAttribute("aria-label");
    await page.keyboard.press(" "); // the second switch moves on
    await expect(active).toHaveCount(1);
    if ((await page.locator("[data-fk-target]:not([disabled]):not([data-scan-skip])").count()) > 1)
      expect(await active.getAttribute("aria-label")).not.toBe(first);
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await input(page)).accepts).toContain("switch");
  });

  test(`${kind}: hold-to-choose accepts a long hold, not a short touch`, { tag: "@desktop" }, async ({ page }) => {
    await setup(page);
    await page.goto(`/demo?access=dwell&kind=${kind}`);
    const target = page.locator("[data-fk-target]:not([disabled])").first();
    await expect(target).toBeVisible();
    const box = (await target.boundingBox())!;
    // A short touch, then away at once: resting on a button also chooses (hover dwell, for eye-gaze and head mice).
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // far shorter than the 600 ms hold
    await page.mouse.move(0, 0);
    expect((await input(page)).accepts).toEqual([]);
    await expect.poll(async () => (await input(page)).events).toContain("accidental_tap");

    await page.waitForTimeout(700); // past the double-tap guard
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    await expect.poll(async () => (await input(page)).accepts.length).toBeGreaterThan(0);
  });
}

test("Enter presses the button that has the focus; with the focus on the cards or nowhere it presses Next (B150, B228)", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/demo?kind=story"); // the story has its Next button from the start
  const text = page.locator("main section");
  const first = await text.innerText();
  const replay = page.getByRole("button", { name: "Listen again" });
  await page.keyboard.press("Tab"); // the keyboard is in use: the focus shows
  await replay.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700); // past the guard against double presses
  expect(await text.innerText()).toBe(first); // "Listen again", not Next
  await replay.evaluate((b) => (b as HTMLElement).blur());
  await page.keyboard.press("Enter");
  await expect.poll(() => text.innerText()).not.toBe(first);
});

test("/demo draws its game once, in every language (B229)", { tag: "@desktop" }, async ({ browser }) => {
  for (const lang of ["uz", "ru", "en"] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await setup(page, lang);
    await page.goto("/demo");
    await expect(page.locator("[data-fk-target]").first()).toBeVisible();
    expect(errors, lang).toEqual([]);
    await context.close();
  }
});
