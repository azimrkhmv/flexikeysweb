import { expect, test, type Page } from "@playwright/test";
import { childPress, loginAs, setup } from "./helpers";

// B240 (28 Dec 2026): Cloudy stands beside every game and reacts: glad with the child after a right answer, big after three
// in a row, only curious after a miss, and he waits without hurrying anybody.

const him = (page: Page) => page.locator(".fk-watcher .fk-mascot");
const act = (page: Page) => him(page).getAttribute("data-act");
const BIG = ["rainbow", "juggle", "rain", "dance"];
const SHORT = ["hop", "clap", "yes", "spin"];

/** Presses the cards of a round until one is right; gives what he did after each press. */
async function round(page: Page) {
  const did: string[] = [];
  const cards = page.locator("main section .fk-opt");
  const next = page.locator("main .fk-act");
  await expect(cards.first()).toBeVisible();
  for (let k = 0; k < (await cards.count()); k++) {
    await cards.nth(k).click();
    did.push((await act(page))!);
    if (await next.isVisible()) break;
    await page.clock.fastForward(900); // Target's own pause between two presses
  }
  await page.clock.fastForward(900);
  await next.click();
  await page.clock.fastForward(900);
  return did;
}

test("he is glad about a right answer, bigger after three in a row, and only curious after a miss", { tag: "@desktop" }, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-28T10:00:00+05:00") });
  await page.addInitScript(() => {
    localStorage.setItem("fk_lang", '"en"');
    localStorage.setItem("fk_howto_count-skill", "9");
  });
  await page.goto("/demo/games?game=count&step=1");
  await expect(him(page)).toBeVisible();
  let row = 0;
  for (let k = 0; k < 4; k++) {
    const did = await round(page);
    for (const miss of did.slice(0, -1)) expect(miss).toBe("peek");
    row = did.length > 1 ? 1 : row + 1;
    expect(row % 3 ? SHORT : BIG).toContain(did.at(-1));
  }
});

test("while the child takes their time he thinks along, and a touch brings him back", { tag: "@desktop" }, async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-28T10:00:00+05:00") });
  await page.addInitScript(() => localStorage.setItem("fk_howto_count-skill", "9"));
  await page.goto("/demo/games?game=count&step=1");
  await expect(him(page)).toHaveAttribute("data-act", "idle");
  await page.clock.runFor(8000);
  expect(await act(page)).toBe("idle");
  await page.clock.runFor(4000);
  await expect(him(page)).toHaveAttribute("data-act", "think");
  await page.mouse.click(5, 5);
  await expect(him(page)).toHaveAttribute("data-act", "idle");
  await page.clock.runFor(131_000);
  await expect(him(page)).toHaveAttribute("data-act", "sleep");
  await page.mouse.click(5, 5);
  await expect(him(page)).toHaveAttribute("data-act", "stretch");
});

test("on a calm screen he stands still, also after an answer", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    db.children.find((c: { id: string }) => c.id === "ch_ali").support = { calm: true };
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  });
  await page.goto("/parent/child/ch_ali");
  await page.getByRole("button", { name: "Play now" }).click();
  await childPress(page.getByRole("button", { name: "Boshlash" }));
  await expect(him(page)).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("main ~ div .fk-mascot:visible")).toHaveCount(0); // one Cloudy, not a second one in the corner
  await page.locator("main section [data-cards] [data-fk-target]").first().click();
  await page.waitForTimeout(400);
  expect(await act(page)).toBe("idle");
  expect(await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest(".fk-watcher")).length)).toBe(0);
});
