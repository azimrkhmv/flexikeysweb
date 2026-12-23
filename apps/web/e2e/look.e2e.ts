import { expect, test, type Page } from "@playwright/test";
import { setup } from "./helpers";

// 23 Dec 2026: Cloud Islands is the default on the landing page, sign-up, log-in and for new accounts; a look saved on an
// old default (B137: Clear sky — soft, before it Warm Hills) moves to it; Account lists it first.

const scheme = (page: Page) => page.locator("html").getAttribute("data-scheme");
const parent = async (page: Page) => {
  await page.goto("/login?demo");
  await page.getByRole("button", { name: "Log in: Parent" }).click();
  await expect(page).toHaveURL(/\/parent/);
};

test("a new visitor sees Cloud Islands on the landing page, log-in, sign-up and the parent pages", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  for (const p of ["/", "/en", "/signup", "/login"]) {
    await page.goto(p);
    expect(await scheme(page), p).toBe("islands");
  }
  await parent(page);
  expect(await scheme(page)).toBe("islands");
  // The sky is behind the title, and the title is in its own colour.
  const [sky, onSky] = await page.evaluate(() => ["--bSky1", "--onSky"].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()));
  expect(sky).toMatch(/^#/);
  expect(onSky).toMatch(/^#/);
  const rgb = `rgb(${[1, 3, 5].map((i) => parseInt(onSky.slice(i, i + 2), 16)).join(", ")})`;
  await expect(page.locator(".fk-top h1")).toHaveCSS("color", rgb);
});

test("Account: Cloud Islands comes first, marked Default, then Buddy and the two soft schemes; a choice is remembered", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await parent(page);
  await page.goto("/parent/account");
  const colours = page.getByRole("group", { name: "Colour" }).first().getByRole("button");
  await expect(colours.nth(0)).toContainText("Cloud Islands");
  await expect(colours.nth(0)).toContainText("Default");
  await expect(colours.nth(2)).toContainText("Clear sky — soft");
  await expect(colours.nth(3)).toContainText("Green valley — soft");
  await expect(colours.nth(0)).toHaveAttribute("aria-pressed", "true");
  await colours.nth(3).click();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "valley_soft");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "valley_soft");
  await page.goto("/"); // the landing page keeps its own look; leaving it brings the parent's back
  expect(await scheme(page)).toBe("islands");
  await page.goto("/parent/account");
  expect(await scheme(page)).toBe("valley_soft");
});

test("B138: the sky scene is behind the landing and parent pages, never on the child's play screen; older schemes don't show it", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/en");
  await expect(page.locator("[data-fk-scene]")).toBeVisible();
  await parent(page);
  await expect(page.locator("[data-fk-scene]")).toBeVisible();
  await expect(page.locator(".fk-panel")).toBeHidden(); // white cards, no glass (B173)
  await page.evaluate(() => localStorage.setItem("fk-look", JSON.stringify({ scheme: "sky_soft", mode: "light", style: "soft", v: 6 })));
  await page.goto("/parent");
  await expect(page.locator("[data-fk-scene]")).toBeVisible();
  await expect(page.locator(".fk-panel")).toBeVisible(); // the glass panel (wide screens)
  await page.goto("/play");
  await expect(page.locator("[data-fk-scene]")).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("fk-look", JSON.stringify({ scheme: "lilac", mode: "light", style: "soft", v: 6 })));
  await page.goto("/parent");
  await expect(page.locator("[data-fk-scene]")).toBeHidden();
  await expect(page.locator(".fk-panel")).toBeHidden();
});

test("B139: Cloudy is the white cloud (no outline), floats with three stars; the plan page bubble counts today; Off and reduced motion stop it", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await parent(page);
  await page.goto("/parent/plan");
  const roam = page.locator(".fk-cloudy");
  await expect(roam.locator(".fk-puff")).toHaveAttribute("data-form", "cloud");
  await expect(roam.locator(".fk-soft-cloudy")).toBeAttached();
  await expect(roam.locator(".fk-twinkle")).toHaveCount(3);
  await expect(roam.locator(".fk-twinkle").first()).toBeVisible();
  // The bubble: one line with today's real numbers, in the page (it never covers content).
  const hello = page.locator("[data-cloudy-hello]");
  await expect(hello.locator(".fk-say")).toHaveText(/^\d+ games?( and \d+ exercises?)? today!$/);
  // "Cloudy moves: Off": no float, no stars (on both Cloudys).
  await page.getByRole("button", { name: /Cloudy moves/ }).first().click();
  await expect(roam).toHaveAttribute("data-still", "");
  await expect(roam.locator(".fk-cloudy-bob")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".fk-twinkle:visible")).toHaveCount(0);
  await page.getByRole("button", { name: /Cloudy moves/ }).first().click();
  // Reduced motion: the same.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".fk-twinkle:visible")).toHaveCount(0);
  await expect(roam.locator(".fk-cloudy-bob")).toHaveCSS("animation-name", "none");
});

test("the island's Cloudy can be pressed: each press makes him the next animal, and he says so", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await parent(page);
  const pal = page.locator(".fk-isle-tap:visible").first();
  await expect(pal).toHaveAttribute("data-form", "cloud");
  await pal.click();
  await expect(pal).not.toHaveAttribute("data-form", "cloud");
  await expect(page.locator(".fk-isle-say:visible").first()).toHaveText(/\S/);
  const first = await pal.getAttribute("data-form");
  await pal.press("Enter"); // the keyboard works too
  await expect(pal).not.toHaveAttribute("data-form", first!);
});

test("a look saved on an old default moves to Cloud Islands; another saved scheme stays", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await parent(page);
  await page.evaluate(() => localStorage.setItem("fk-look", JSON.stringify({ scheme: "warm", mode: "light", style: "sharp" })));
  await page.goto("/parent");
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "islands");
  await expect(page.locator("html")).toHaveAttribute("data-style", "sharp");
  await page.evaluate(() => localStorage.setItem("fk-look", JSON.stringify({ scheme: "lilac", mode: "light", style: "soft" })));
  await page.goto("/parent");
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "lilac");
});
