import { expect, test, type Page } from "@playwright/test";
import { setup } from "./helpers";

// B137 (Update 5 spec 2, 29 Nov 2026): Clear sky — soft is the default on the landing page, sign-up, log-in and for
// new accounts; a look saved on the old default moves to it; Account lists the two soft schemes first.

const scheme = (page: Page) => page.locator("html").getAttribute("data-scheme");
const parent = async (page: Page) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Log in: Parent" }).click();
  await expect(page).toHaveURL(/\/parent/);
};

test("a new visitor sees Clear sky — soft on the landing page, log-in, sign-up and the parent pages", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  for (const p of ["/", "/en", "/signup", "/login"]) {
    await page.goto(p);
    expect(await scheme(page), p).toBe("sky_soft");
  }
  await parent(page);
  expect(await scheme(page)).toBe("sky_soft");
  // The page colour is the scheme's sky, not Warm Hills' white.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--skyTop").trim().toUpperCase())).toBe("#BFE0FA");
});

test("Account: the two soft schemes come first, Clear sky — soft marked Default; a choice is remembered", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await parent(page);
  await page.goto("/parent/account");
  const colours = page.getByRole("group", { name: "Colour" }).first().getByRole("button");
  await expect(colours.nth(0)).toContainText("Clear sky — soft");
  await expect(colours.nth(0)).toContainText("Default");
  await expect(colours.nth(1)).toContainText("Green valley — soft");
  await expect(colours.nth(0)).toHaveAttribute("aria-pressed", "true");
  await colours.nth(1).click();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "valley_soft");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "valley_soft");
  await page.goto("/"); // the landing page keeps its own look; leaving it brings the parent's back
  expect(await scheme(page)).toBe("sky_soft");
  await page.goto("/parent/account");
  expect(await scheme(page)).toBe("valley_soft");
});

test("B138: the sky scene is behind the landing and parent pages, never on the child's play screen; older schemes don't show it", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await page.goto("/en");
  await expect(page.locator("[data-fk-scene]")).toBeVisible();
  await parent(page);
  await expect(page.locator("[data-fk-scene]")).toBeVisible();
  await expect(page.locator(".fk-panel")).toBeVisible(); // the glass panel (wide screens)
  await page.goto("/play");
  await expect(page.locator("[data-fk-scene]")).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("fk-look", JSON.stringify({ scheme: "lilac", mode: "light", style: "soft", v: 5 })));
  await page.goto("/parent");
  await expect(page.locator("[data-fk-scene]")).toBeHidden();
  await expect(page.locator(".fk-panel")).toBeHidden();
});

test("a look saved on the old default (Warm Hills) moves to Clear sky — soft; another saved scheme stays", { tag: "@desktop" }, async ({ page }) => {
  await setup(page);
  await parent(page);
  await page.evaluate(() => localStorage.setItem("fk-look", JSON.stringify({ scheme: "warm", mode: "light", style: "sharp" })));
  await page.goto("/parent");
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "sky_soft");
  await expect(page.locator("html")).toHaveAttribute("data-style", "sharp");
  await page.evaluate(() => localStorage.setItem("fk-look", JSON.stringify({ scheme: "lilac", mode: "light", style: "soft" })));
  await page.goto("/parent");
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "lilac");
});
