import { describe, expect, it } from "vitest";
import { authApi } from "@/lib/api/auth";
import { googleProblem, googleStartHref, showGoogle } from "./google";

// B231: Continue with Google.
describe("Google sign-in", () => {
  it("the button shows only on the real site with Google on, and not in an old Android app", () => {
    expect(showGoogle(true, { google: true }, null)).toBe(true);
    expect(showGoogle(true, { google: false }, null)).toBe(false);
    expect(showGoogle(true, null, null)).toBe(false); // no answer (yet): email only
    expect(showGoogle(false, { google: true }, null)).toBe(false); // the demo
    expect(showGoogle(true, { google: true }, "1.0.1")).toBe(false); // Google refuses web views
    expect(showGoogle(true, { google: true }, "1.1.0")).toBe(true); // B232: opens a browser tab
    expect(showGoogle(true, { google: false }, "1.1.0")).toBe(false);
  });

  it("is a plain same-site link to the server", () => {
    expect(googleStartHref({ lang: "uz" })).toBe("/api/v1/auth/google/start?lang=uz");
    expect(googleStartHref({ lang: "uz" }, "1.1.0")).toBe("/api/v1/auth/google/start?lang=uz&app=1");
    expect(googleStartHref({ lang: "ru", next: "/parent/child/1", invite: "AB12" })).toBe("/api/v1/auth/google/start?lang=ru&next=%2Fparent%2Fchild%2F1&invite=AB12");
  });

  it("reads Google's answer on /login", () => {
    expect(googleProblem("?google=cancelled")).toBe("auth.google.cancelled");
    expect(googleProblem("?next=/parent&google=failed")).toBe("auth.google.failed");
    expect(googleProblem("?google=unavailable")).toBe("auth.google.unavailable");
    expect(googleProblem("?google=use_email")).toBe("auth.google.useEmail");
    expect(googleProblem("?google=toString")).toBeNull();
    expect(googleProblem("")).toBeNull();
  });

  it("the demo has no Google sign-in", async () => {
    await expect(authApi.googleFinish("t", "uz")).rejects.toMatchObject({ code: "not_available" });
  });
});
