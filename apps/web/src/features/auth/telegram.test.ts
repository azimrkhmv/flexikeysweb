import { describe, expect, it } from "vitest";
import { authApi } from "@/lib/api/auth";
import { sel } from "@/lib/api/selectors";
import { showTelegram, telegramProblem, telegramStartHref } from "./telegram";

// B168: Log in with Telegram.
describe("Telegram sign-in", () => {
  it("the button shows only on the real site with Telegram on", async () => {
    expect(showTelegram(true, { telegram: true })).toBe(true);
    expect(showTelegram(true, { telegram: false })).toBe(false); // the server has Telegram off
    expect(showTelegram(true, null)).toBe(false); // no answer (yet): email only
    expect(showTelegram(false, { telegram: true })).toBe(false); // the demo (mock mode) never shows it
    expect(await authApi.authMethods()).toEqual({ email: true, telegram: false, google: false }); // the demo's answer
  });

  it("is a plain same-site link to the server", () => {
    expect(telegramStartHref({ lang: "uz" })).toBe("/api/v1/auth/telegram/start?lang=uz");
    expect(telegramStartHref({ lang: "ru", next: "/parent/child/1", invite: "AB12" })).toBe("/api/v1/auth/telegram/start?lang=ru&next=%2Fparent%2Fchild%2F1&invite=AB12");
    expect(telegramStartHref({ lang: "en", link: true, next: "/parent/account" })).toBe("/api/v1/auth/telegram/start?lang=en&next=%2Fparent%2Faccount&link=1");
  });

  it("reads Telegram's answer on /login", () => {
    expect(telegramProblem("?tg=cancelled")).toBe("auth.tg.cancelled");
    expect(telegramProblem("?next=/parent&tg=failed")).toBe("auth.tg.failed");
    expect(telegramProblem("?tg=unavailable")).toBe("auth.tg.unavailable");
    expect(telegramProblem("?tg=<script>")).toBeNull();
    expect(telegramProblem("")).toBeNull();
  });

  it("a Telegram-only parent still does the sign-up step (consent, district)", () => {
    expect(sel.needsSignup({ role: "parent", telegramLinked: true })).toBe(true);
    expect(sel.needsSignup({ role: "parent", telegramLinked: true, consentVersion: "v1" })).toBe(false);
    expect(sel.needsSignup({ role: "physio", telegramLinked: true })).toBe(false); // staff skip it (A1.9)
  });

  it("the demo has no Telegram sign-in", async () => {
    await expect(authApi.telegramFinish("t", "uz")).rejects.toMatchObject({ code: "not_available" });
  });
});
