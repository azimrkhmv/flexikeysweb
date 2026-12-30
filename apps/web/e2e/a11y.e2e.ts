import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yIssues, loginAs, setup } from "./helpers";

// PRD §36.7: axe reports no serious or critical issues on adult pages; child pages are scanned too.
async function scan(page: Page, path: string) {
  await page.goto(path);
  if (path.includes("#")) await page.reload(); // a hash-only change keeps the old tab mounted
  await expect(page.locator("h1").first()).toBeVisible();
  await expectNoA11yIssues(page, path);
}

// One viewport is enough for rule checks.
test.describe("axe", { tag: "@desktop" }, () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  for (const path of ["/", "/pricing", "/privacy", "/login", "/demo"])
    test(`public ${path}`, async ({ page }) => scan(page, path));

  // One test for each page: all 14 in one took almost the whole 30 s, and more on GitHub.
  for (const path of ["/parent", "/parent/week", "/parent/path/ch_ali", "/parent/games", "/parent/levels", "/parent/child/ch_ali", "/parent/child/ch_ali#aac", "/parent/children/new", "/parent/reports", "/parent/help", "/parent/kit", "/parent/billing", "/parent/assistant", "/parent/account"])
    test(`parent area ${path}`, async ({ page }) => {
      await loginAs(page, "Parent");
      await scan(page, path);
    });

  const STAFF = {
    "Video reviewer": ["/physio"],
    Therapist: ["/therapist", "/therapist/child/ch_ali"],
    Clinic: ["/clinic"],
    Admin: ["/admin", "/admin/users", "/admin/billing", "/admin/kits", "/admin/content", "/admin/audit"],
  } as const;
  for (const [role, paths] of Object.entries(STAFF) as [keyof typeof STAFF, readonly string[]][])
    test(`${role} area`, async ({ page }) => {
      await loginAs(page, role);
      for (const p of paths) await scan(page, p);
    });

  test("child mode start screen", async ({ page }) => {
    await loginAs(page, "Parent");
    await page.goto("/parent/child/ch_ali");
    await page.getByRole("button", { name: "Play now" }).click();
    await scan(page, "/play");
  });
});

test("child page tabs work with arrow keys", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await loginAs(page, "Parent");
  await page.goto("/parent/child/ch_ali");
  const plan = page.getByRole("tab", { name: "Plan" });
  await plan.focus();
  await page.keyboard.press("ArrowRight");
  const progress = page.getByRole("tab", { name: "Progress" });
  await expect(progress).toBeFocused();
  await expect(progress).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Progress" })).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Privacy" })).toBeFocused();
  await page.keyboard.press("ArrowRight"); // wraps
  await expect(plan).toBeFocused();
});

test("game replay and watch-again are full-size child targets", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/demo");
  await page.getByRole("button", { name: /Colors in order/ }).click();
  for (const name of ["Listen again", "Show me again"]) {
    const b = page.locator(`[data-fk-target][aria-label="${name}"]`);
    await expect(b).toHaveCount(1);
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(64);
  }
});

/** The words that end in "…" or reach out of the thing they stand in (a card, a day, a label). */
function squeezed() {
  const bad: string[] = [];
  const texts = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
  for (let n = texts.nextNode(); n; n = texts.nextNode()) {
    const e = n.parentElement!;
    if (!n.textContent!.trim() || e.closest(".sr-only, [aria-hidden=true], svg, option, style")) continue;
    if (getComputedStyle(e).textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1) bad.push(`cut: ${n.textContent}`);
    const range = document.createRange();
    range.selectNodeContents(n);
    const word = range.getBoundingClientRect();
    for (let box: HTMLElement | null = e; box; box = box.parentElement) {
      const s = getComputedStyle(box);
      if (s.overflowX === "auto" || s.overflowX === "scroll") break; // a row that slides
      if (s.borderTopWidth === "0px" && s.backgroundColor === "rgba(0, 0, 0, 0)" && s.backgroundImage === "none") continue;
      const edge = box.getBoundingClientRect();
      if (word.left < edge.left - 1 || word.right > edge.right + 1) bad.push(`out of its box: ${n.textContent}`);
      break;
    }
  }
  return bad;
}

// Phones (PRD §36.5): every role's pages fit a 375 px screen with no sideways scrolling.
test.describe("phone width", { tag: "@desktop" }, () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true });
  const AREAS = {
    Parent: ["/parent", "/parent/week", "/parent/child/ch_ali", "/parent/child/ch_ali#aac", "/parent/children/new", "/parent/reports", "/parent/billing", "/parent/assistant", "/parent/account"],
    "Video reviewer": ["/physio"],
    Therapist: ["/therapist", "/therapist/child/ch_ali"],
    Admin: ["/admin", "/admin/users", "/admin/billing", "/admin/kits", "/admin/content", "/admin/audit"],
  } as const;
  async function fits(page: Page, path: string) {
    await page.goto(path);
    if (path.includes("#")) await page.reload();
    await expect(page.locator("h1").first()).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, `${path} scrolls sideways by ${over}px`).toBeLessThanOrEqual(0);
  }
  test.beforeEach(async ({ page }) => {
    await setup(page); // the viewport is set here: runs in the desktop project only
  });
  test("public pages", async ({ page }) => {
    for (const p of ["/", "/pricing", "/privacy", "/login", "/signup", "/demo"]) await fits(page, p);
  });
  test("in Uzbek and Russian no word is cut or leaves its box (B248)", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await loginAs(page, "Parent"); // the buttons of the demo are in English
    for (const lang of ["uz", "ru"]) {
      await page.evaluate((l) => localStorage.setItem("fk_lang", JSON.stringify(l)), lang);
      for (const path of ["/parent/week", "/parent/reports", "/parent/levels", "/parent/child/ch_ali#sharing"]) {
        await fits(page, path);
        expect(await page.evaluate(squeezed), `${path} in ${lang}`).toEqual([]);
      }
    }
  });
  for (const [role, paths] of Object.entries(AREAS) as [keyof typeof AREAS, readonly string[]][])
    test(`${role} area`, async ({ page }) => {
      await loginAs(page, role);
      for (const p of paths) await fits(page, p);
    });
});
