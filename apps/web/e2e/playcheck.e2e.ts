import { expect, test, type Page } from "@playwright/test";
import { loginAs, setup } from "./helpers";
import { failureSounds, watchChild } from "./noFailure";

// B15: the play check's first stage finds the child's five access settings in about 2 minutes, with no timer,
// no red, no X and no failure sound: after each touch and each hold the page is compared with how it was before (B211).

const ball = (page: Page) => page.locator("[data-ball]");
async function center(page: Page) {
  const b = (await ball(page).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
/** Does what the child does, `ms` long, and looks at the page all the time: nothing of rule 7 may appear or be heard. */
async function gently(page: Page, act: () => Promise<void>, ms = 0) {
  await page.evaluate(() => window.fkWatch.take());
  const before = await page.evaluate(() => window.fkWatch.settle());
  await act();
  const [during] = await Promise.all([page.evaluate((t) => window.fkWatch.appeared(t), Math.max(ms - 100, 0)), page.waitForTimeout(ms)]);
  if (ms) await page.mouse.up();
  const after = await page.evaluate(() => window.fkWatch.appeared(250)); // also a child's pace: the next touch is never a repeat
  const heard = await page.evaluate(() => window.fkWatch.take());
  expect([...before, ...during, ...after, ...failureSounds(heard)]).toEqual([]);
  expect(heard.notes.length).toBeGreaterThan(0); // every touch has its sound, a missed one too
}
async function tapBall(page: Page) {
  await page.waitForTimeout(200); // a child's pace: never a repeat
  const c = await center(page);
  await gently(page, () => page.mouse.click(c.x, c.y));
}
async function holdBall(page: Page, ms: number) {
  await page.waitForTimeout(300);
  const c = await center(page);
  await page.mouse.move(c.x, c.y);
  await gently(page, () => page.mouse.down(), ms);
}
/** Nobody touches anything for a second: nothing counts down. */
async function rest(page: Page) {
  await page.evaluate(() => window.fkWatch.settle());
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.fkWatch.idle())).toEqual([]);
}
const saved = (page: Page) =>
  page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!);
    return { profile: db.accessProfiles.find((a: { childId: string }) => a.childId === "ch_ali"), access: db.children.find((c: { id: string }) => c.id === "ch_ali").access };
  });

test.beforeEach(async ({ page }) => {
  await setup(page);
  await watchChild(page);
  await loginAs(page, "Parent");
  // The browser allows sound only after a touch, and this page itself never asks for it: a game page does. So the
  // family plays the demo first and comes here without loading a new page, and the sounds can be heard and judged.
  await page.goto("/demo");
  await page.locator("main section h2").first().click();
  await page.evaluate(() => (window as unknown as { next: { router: { push: (to: string) => void } } }).next.router.push("/parent/child/ch_ali"));
  await page.getByRole("tab", { name: "Plan" }).click();
  await page.getByRole("link", { name: "Play check" }).click();
  await page.getByRole("button", { name: "Start" }).click();
});

test("a child who touches easily: touch, the smallest buttons, their own hold time", async ({ page }) => {
  const started = Date.now();
  await expect(ball(page).locator("svg path")).toHaveCount(3); // a drawn ball, not a plain circle (B265)
  await rest(page);
  for (let i = 0; i < 5; i++) await tapBall(page); // input mode
  for (let i = 0; i < 6; i++) await tapBall(page); // the balls shrink to 12 mm, every one reached
  await expect(page.getByText("Hold the ball, and let go when you like.")).toBeVisible();
  for (let i = 0; i < 3; i++) await holdBall(page, 1500);
  await expect(page.getByRole("heading", { name: "Done! Now the games fit Ali" })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(120_000); // well within the spec's 2 minutes, at a child's pace
  await expect(page.getByText("Choosing with a normal touch.")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/parent\/plan/); // B126: straight to the plan
  const { profile, access } = await saved(page);
  expect(profile).toMatchObject({ inputMode: "touch", minTargetMm: 12, dwellMs: 1200, repeatLock: false, releaseOk: true, helpedByAdult: false });
  expect(access).toBe("touch");
});

test("a child for whom touching and holding are hard gets switch scanning", async ({ page }) => {
  const area = (await page.getByTestId("check-area").boundingBox())!;
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(200);
    await gently(page, () => page.mouse.click(area.x + 10, area.y + 10)); // touches that don't reach the ball
  }
  await expect(page.getByText("Hold the ball until it turns green!")).toBeVisible(); // hold-to-choose offered
  await rest(page);
  for (let i = 0; i < 5; i++) await holdBall(page, 200); // let go long before it turns green
  await expect(page.getByText("Choosing with a switch: the buttons light up one by one.")).toBeVisible();
  await page.getByText("I helped during the check").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/parent\/plan/); // B126: straight to the plan
  const { profile, access } = await saved(page);
  expect(profile).toMatchObject({ inputMode: "switch", helpedByAdult: true });
  expect(access).toBe("scan"); // every game now scans
});

test("a child for whom holding is easier: one touch still chooses, unless the parent ticks holding", async ({ page }) => {
  test.setTimeout(60_000); // fourteen holds at a child's pace take almost 30 seconds by themselves
  const area = (await page.getByTestId("check-area").boundingBox())!;
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(200);
    await page.mouse.click(area.x + 10, area.y + 10);
  }
  await expect(page.getByText("Hold the ball until it turns green!")).toBeVisible();
  for (let i = 0; i < 11; i++) await holdBall(page, 1300); // five holds, then the six sizes
  await expect(page.getByText("Hold the ball, and let go when you like.")).toBeVisible();
  for (let i = 0; i < 3; i++) await holdBall(page, 1500);
  await expect(page.getByText("Choosing with a normal touch.")).toBeVisible();
  const tick = page.getByText(/Choose by holding a button for 1\.\d seconds/);
  await tick.click();
  await expect(page.getByText("Choosing by holding a button.")).toBeVisible();
  await tick.click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/parent\/plan/);
  const { profile, access } = await saved(page);
  expect(profile).toMatchObject({ inputMode: "touch" });
  expect(access).toBe("touch");
  // In this child's own screens one quick press (a few ms) is enough.
  await page.goto("/play");
  await page.getByRole("button", { name: "Ali" }).click();
  const start = page.getByRole("button", { name: "Boshlash" }); // Ali plays in Uzbek
  await expect(start).toBeVisible();
  await page.waitForTimeout(700); // past the guard against double presses
  await start.click();
  await expect(start).toBeHidden();
});

test("opened as the first page, the check has its sounds too (B227)", async ({ page }) => {
  await expect(page.getByTestId("check-area")).toBeVisible();
  await page.reload(); // now it is the first page: the sound that the demo switched on is gone
  await page.getByRole("button", { name: "Start" }).click();
  await tapBall(page); // looks for a sound of every touch
});
