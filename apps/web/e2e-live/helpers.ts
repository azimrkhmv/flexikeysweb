import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { PLAIN, quickStart, type QuickAnswers } from "../e2e/journeys/quick";

// Shared steps of the live browser tests (the real server, apps/api; the email is simulated: the code is on screen).

export const pick = (page: Page, question: string | RegExp, option: string) => page.getByRole("group", { name: question }).getByText(option, { exact: true }).click();
export const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true }).click();
export const skip = (page: Page) => page.getByRole("button", { name: "Skip for now" }).click();
/** B124: a fresh sign-in email (the name is kept from the phone days). */
export const newPhone = (prefix: string) => `t${prefix}${String(Date.now()).slice(-7)}@example.com`;

/** The date of birth: its Day / Month / Year boxes (B60). */
export async function birthDate(page: Page, iso: string) {
  const [y, m, d] = iso.split("-");
  const box = page.getByRole("group", { name: "Date of birth" });
  await box.getByLabel("Day").fill(String(Number(d)));
  await box.getByLabel("Month").selectOption(String(Number(m)));
  await box.getByLabel("Year").fill(y);
}

/** Email and code; a new email then gets the district and consent step. */
export async function signIn(page: Page, phone: string) {
  await page.addInitScript(() => {
    localStorage.setItem("fk_lang", JSON.stringify("en"));
    localStorage.setItem("fk-tour", "1"); // Cloudy's tour is answered: its window covers "Add card" (B178)
  });
  await page.goto("/login");
  const english = page.getByRole("button", { name: "English" });
  if (await english.isVisible()) await english.click();
  await page.getByLabel("Email", { exact: true }).fill(phone);
  await page.getByRole("button", { name: "Send the code" }).click();
  const code = (await page.getByText(/Your code is \d{6}/).innerText()).match(/\d{6}/)![0];
  await page.getByLabel("Code from the email").fill(code);
  await page.getByRole("button", { name: "Continue" }).click();
}

export async function signUp(page: Page, phone: string) {
  await signIn(page, phone);
  await page.getByLabel("City or region").selectOption("tashkent_city"); // B113: no region is preset
  await page.getByLabel("District").selectOption({ index: 1 });
  await page.getByText("I agree to the Privacy policy").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/parent$/); // B147: the welcome screen after sign-up
}

// B130: the live tests answer the questionnaire new families get (the server's default, 2026-10-16, as in production)
// through the quick start (B103), with e2e/journeys/quick.ts. They answered P1-P41 before, so the server had to be
// started with one set or the other, and the test of the new questionnaire skipped itself.

/** The quick start up to the health consent: the child is made (name, date of birth, ...). Returns the child's id. */
export async function childStep(page: Page, name: string) {
  await page.goto("/parent/children/new?quick=1");
  await quickStart(page, { ...PLAIN, A1: name }, "en", "health_consent");
  await expect(page).toHaveURL(/child=/);
  return new URL(page.url()).searchParams.get("child")!;
}

/** A child with a first plan: the quick start to its end (no doctor's hold unless `answers` say so). Returns the id. */
export async function childWithPlan(page: Page, name: string, answers: QuickAnswers = {}) {
  await page.goto("/parent/children/new?quick=1");
  await quickStart(page, { ...PLAIN, A1: name, ...answers }, "en");
  await expect(page.getByRole("link", { name: "See the plan" })).toBeVisible();
  return new URL(page.url()).searchParams.get("child")!;
}
/** Calls the server from the page, with the page's session cookies. */
export const fromServer = (page: Page, path: string) =>
  page.evaluate((p) => fetch(`/api/v1${p}`, { headers: { "X-Auth-Transport": "cookie" } }).then((r) => r.json()), path);

/** The signed-in owner's family on Pro (its 7-day trial): for what Free does not include (A7.2). */
export async function startTrial(page: Page) {
  const status = await page.evaluate(() =>
    fetch("/api/v1/family/trial", {
      method: "POST",
      headers: { "X-Auth-Transport": "cookie", "X-CSRF-Token": document.cookie.split("; ").find((c) => c.startsWith("fk_csrf="))?.slice(8) ?? "" },
    }).then((r) => r.status),
  );
  expect(status).toBe(200);
}

// ---------------------------------------------------------------- straight to the server (test setup)
export const API = process.env.FK_API_ORIGIN ?? "http://localhost:8000";
const SERVER_DIR = path.resolve(__dirname, "../../api");

/** Runs a server command (apps/api app/cli.py), e.g. create-admin; what an operator does on the server. */
export const serverCommand = (...args: string[]) => execFileSync("uv", ["run", "python", "-m", "app.cli", ...args], { cwd: SERVER_DIR, stdio: "pipe" }).toString();

/** The first admin, made on the server; returns the authenticator key it prints (A13.1). */
export function createAdmin(phone: string): string {
  return serverCommand("create-admin", phone).match(/authenticator app: ([A-Z2-7]+)/)![1];
}

/** The authenticator app's 6-digit code for this key now (TOTP, RFC 6238). */
export function totpCode(key: string, at = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...key].map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const bytes = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = createHmac("sha1", bytes).update(counter).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** An admin signed in through the server: the email code, then the authenticator code. */
export async function adminBearerFor(phone: string, key: string) {
  const sms = await bearerFor(phone);
  const r = await fetch(`${API}/api/v1/auth/second-step`, { method: "POST", headers: { ...sms, "Content-Type": "application/json" }, body: JSON.stringify({ code: totpCode(key) }) });
  const { accessToken } = await r.json();
  return { Authorization: `Bearer ${accessToken}` };
}

/** Signs a staff email in through the server's own addresses (app-style Bearer token). */
export async function bearerFor(phone: string) {
  const call = (path: string, body: unknown, token?: string) =>
    fetch(`${API}/api/v1${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    }).then((r) => r.json());
  const { demoCode } = await call("/auth/email/start", { email: phone });
  const { accessToken } = await call("/auth/email/verify", { email: phone, code: demoCode });
  return { Authorization: `Bearer ${accessToken}` };
}

/** Test setup: a fresh admin and physiotherapist, an uploaded file for this exercise and language, approved. */
export async function approvedVideo(exerciseId: string, lang: "uz" | "ru" | "en") {
  const adminPhone = `a90${String(Date.now()).slice(-7)}@example.com`;
  serverCommand("load-exercises");
  const admin = { ...(await adminBearerFor(adminPhone, createAdmin(adminPhone))), "Content-Type": "application/json" };
  const physioPhone = `p97${String(Date.now() + 1).slice(-7)}@example.com`;
  await fetch(`${API}/api/v1/admin/users`, { method: "POST", headers: admin, body: JSON.stringify({ email: physioPhone, role: "physio" }) });
  const file = { exerciseId, lang };
  const link = await (await fetch(`${API}/api/v1/admin/videos/upload-link`, { method: "POST", headers: admin, body: JSON.stringify(file) })).json();
  await fetch(link.uploadUrl, { method: "PUT", body: new Uint8Array(1024), headers: { "Content-Type": "video/mp4" } });
  const video = await (await fetch(`${API}/api/v1/admin/videos`, { method: "POST", headers: admin, body: JSON.stringify({ ...file, storageKey: link.storageKey }) })).json();
  const physio = { ...(await bearerFor(physioPhone)), "Content-Type": "application/json" };
  const r = await fetch(`${API}/api/v1/review/videos/${video.id}`, { method: "POST", headers: physio, body: JSON.stringify({ decision: "approved" }) });
  if (!r.ok) throw new Error(`approve failed: ${r.status}`);
}
