import { expect, test } from "@playwright/test";
import { loginAs, setup, TINY_JPEG } from "./helpers";

// B106 (Warm Hills spec §7): the Exercises page. B146: only videos approved in this language are listed (the slots
// still waiting for the physiotherapist are not); the child's plan comes first; play opens the video full screen; an
// admin uploads a video, the physiotherapist approves it (product rule 3), and then the parent sees and plays it.

const NEW_SLOTS = ["Reach for a toy", "Open and close the hand", "Sitting balance", "Tummy time with a toy", "Animal walks", "Rolling to the side"];

test("the Exercises page: only approved videos, the plan first, play goes full screen (B106, B146)", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/exercises");
  const main = page.locator("main").last();
  await expect(main.getByRole("heading", { name: "Exercises", level: 1 })).toBeVisible();
  await expect(main.getByText("A video appears here only after our physiotherapist approves the exercise.")).toBeVisible();
  for (const name of NEW_SLOTS) {
    await expect(main.locator("li").filter({ has: page.getByRole("heading", { name, exact: true }) })).toHaveCount(0);
  }
  await expect(main.getByText("Waiting for physio check")).toHaveCount(0);
  const cards = main.locator("li");
  await expect(cards.first()).toContainText("about 2 min");
  expect(await cards.count()).toBe(await cards.filter({ hasText: "Checked by a specialist" }).count());
  // The child's plan first: every "In the plan" card comes before the first card that is not in the plan.
  const tags = await cards.evaluateAll((all) => all.map((c) => c.textContent?.includes("In the plan") ?? false));
  expect(tags[0]).toBe(true);
  expect(tags.lastIndexOf(true)).toBeLessThan(tags.indexOf(false));
  // An approved video plays (the demo's placeholder clip), full screen straight away.
  await cards.first().getByRole("button", { name: /^Play the video/ }).click();
  await expect(cards.first().locator("video")).toHaveAttribute("src", /\/placeholder-videos\/\w+\.en\.mp4$/);
  // The video itself is full screen, not a box around it: only then does the player's own button make it small again.
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe("VIDEO");
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  const small = (await cards.first().locator("video").boundingBox())!;
  expect(small.width).toBeLessThan(700); // back in its card, still playing

  // An admin uploads a video for a slot; it waits for the physiotherapist.
  await loginAs(page, "Admin");
  await page.goto("/admin/content");
  await expect(page.getByRole("heading", { name: "Exercise videos" })).toBeVisible();
  const form = page.locator("section").filter({ hasText: "Add a generated video file" });
  await form.getByRole("combobox").nth(0).selectOption({ label: "Reach for a toy" });
  await form.getByRole("combobox").nth(1).selectOption("en");
  await form.getByLabel("Video file").setInputFiles({ name: "reach.mp4", mimeType: "video/mp4", buffer: Buffer.from("pretend video") });
  await form.getByRole("button", { name: "Send to review" }).click();
  await expect(form.getByText("Saved.")).toBeVisible();
  const row = page.locator("tr").filter({ hasText: "Reach for a toy" });
  await expect(row.locator("td").nth(3)).toHaveText("Waiting for physio check"); // en is the third language column

  // The physiotherapist approves it; then the parent sees it and can play it.
  await loginAs(page, "Video reviewer");
  const item = page.locator("li").filter({ hasText: "Reach for a toy" }).filter({ hasText: "English" });
  await item.getByRole("button", { name: "Approve" }).click();
  await expect(item).toHaveCount(0);
  await loginAs(page, "Parent");
  await page.goto("/parent/exercises");
  const reach = page.locator("main").last().locator("li").filter({ has: page.getByRole("heading", { name: "Reach for a toy", exact: true }) });
  await expect(reach).toContainText("Checked by a specialist");
  await reach.getByRole("button", { name: /^Play the video/ }).click();
  await expect(reach.locator("video")).toHaveAttribute("src", /^blob:/);
});

test("a card shows a picture of its video; one that does not load leaves the plain play button", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/exercises");
  const cards = page.locator("main").last().locator("li");
  await expect(cards.first()).toBeVisible();
  await expect(cards.locator("img")).toHaveCount(0); // the demo's clips have no pictures
  let there = true;
  await page.route("**/test-picture.jpg", (r) =>
    there ? r.fulfill({ contentType: "image/jpeg", headers: { "Cache-Control": "no-store" }, body: Buffer.from(TINY_JPEG, "base64") }) : r.fulfill({ status: 404 }),
  );
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!) as { videos: { versions: Record<string, { poster?: string }> }[] };
    for (const v of db.videos) if (v.versions.en) v.versions.en.poster = "/test-picture.jpg";
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  });
  await page.reload();
  const first = cards.first();
  await expect.poll(() => first.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(16);
  await first.getByRole("button", { name: /^Play the video/ }).click();
  await expect(first.locator("video")).toHaveAttribute("src", /placeholder-videos/);
  await expect(first.locator("img")).toHaveCount(0);

  there = false;
  await page.reload();
  await expect(first.getByRole("button", { name: /^Play the video/ })).toBeVisible();
  await expect(first.locator("img")).toHaveCount(0);
});

test("a doctor's hold puts one line at the top (B129); a language with no video says so (B146)", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/exercises");
  const main = page.locator("main").last();
  const count = await main.locator("li").count();
  expect(count).toBeGreaterThan(10); // the demo approves most of the library
  await expect(main.getByRole("note")).toHaveCount(0);
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!) as { roadmaps: { childId: string; exercisesAllowed: boolean }[] };
    db.roadmaps.find((r) => r.childId === "ch_ali")!.exercisesAllowed = false;
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  });
  await page.reload();
  await expect(main.getByRole("note")).toHaveText("Exercises are added once your doctor allows them.");
  await expect(main.locator("li")).toHaveCount(count); // the videos are still there to look at

  // No approved video in this language: one line instead of an empty page.
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("fk_db_v1")!) as { videos: { versions: Record<string, unknown> }[] };
    for (const v of db.videos) delete v.versions.en;
    localStorage.setItem("fk_db_v1", JSON.stringify(db));
  });
  await page.reload();
  await expect(main.locator("li")).toHaveCount(0);
  await expect(main.getByText("No videos in this language yet.", { exact: false })).toBeVisible();
});
