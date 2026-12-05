import { afterEach, describe, expect, it, vi } from "vitest";
import { verifySecondStep } from "@/features/auth/secondStep";
import { api, ApiError } from "@/lib/api";
import { gateRedirect } from "@/lib/gate";
import { CONSENT_VERSION } from "@/lib/api/schema";
import { common } from "@/messages/common";
import type { User } from "@/lib/types";

const person = (x: Partial<User>): User => ({ id: "u1", name: "A", role: "parent", status: "active", uiLang: "uz", email: "a@b.uz", consentVersion: CONSENT_VERSION, createdAt: "2026-12-05T00:00:00Z", ...x }) as User;

describe("gateRedirect (who may see a dashboard area)", () => {
  it("sends an admin without the authenticator step back to the login page, which opens on that step", () => {
    const admin = person({ role: "admin", needsSecondStep: true });
    expect(gateRedirect(admin, ["admin"], "/admin", false)).toBe("/login?next=%2Fadmin");
    expect(gateRedirect(admin, ["admin"], "/admin/users", false)).toBe("/login?next=%2Fadmin%2Fusers");
  });

  it("lets an admin in after the authenticator step", () => {
    expect(gateRedirect(person({ role: "admin" }), ["admin"], "/admin", false)).toBeNull();
  });

  it("keeps the other rules", () => {
    expect(gateRedirect(null, ["parent"], "/parent", false)).toBe("/login?next=%2Fparent");
    expect(gateRedirect(person({}), ["admin"], "/admin", false)).toBe("/parent");
    expect(gateRedirect(person({ consentVersion: undefined }), ["parent"], "/parent", false)).toBe("/signup");
    expect(gateRedirect(person({}), ["parent"], "/parent", true)).toBe("/play");
    expect(gateRedirect(person({}), ["parent"], "/parent", false)).toBeNull();
  });
});

describe("verifySecondStep (the admin's authenticator code)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("a wrong code gets its own message, not the email code's 'check the email'", async () => {
    vi.spyOn(api, "verifySecondStep").mockRejectedValue(new ApiError("invalid_code"));
    await expect(verifySecondStep("123456")).rejects.toMatchObject({ code: "invalid_second_code" });
    for (const lang of ["en", "uz", "ru"] as const) {
      const text = (common[lang] as Record<string, string>)["err.invalid_second_code"];
      expect(text, lang).toBeTruthy();
      expect(text).toContain("30");
    }
  });

  it("other errors pass through unchanged", async () => {
    vi.spyOn(api, "verifySecondStep").mockRejectedValue(new ApiError("too_many_tries"));
    await expect(verifySecondStep("123456")).rejects.toMatchObject({ code: "too_many_tries" });
  });
});
