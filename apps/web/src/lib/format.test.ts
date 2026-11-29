import { describe, expect, it } from "vitest";
import { fmtPlanDay } from "./format";

// B128: plan days in words in all three languages, the same on every browser (founders saw "M11 29, Sun").
describe("fmtPlanDay", () => {
  it("writes the founders' day in each language", () => {
    expect(fmtPlanDay("2026-11-29", "uz")).toBe("29-noyabr, yakshanba");
    expect(fmtPlanDay("2026-11-29", "ru")).toBe("29 ноября, воскресенье");
    expect(fmtPlanDay("2026-11-29", "en")).toBe("Sunday, 29 November");
  });

  it("gets every weekday and month right, and has a short form", () => {
    expect(fmtPlanDay("2026-01-05", "uz")).toBe("5-yanvar, dushanba");
    expect(fmtPlanDay("2026-02-28", "ru")).toBe("28 февраля, суббота");
    expect(fmtPlanDay("2026-12-31", "en")).toBe("Thursday, 31 December");
    expect(fmtPlanDay("2026-07-01", "uz", true)).toBe("1-iyul");
    expect(fmtPlanDay("2026-07-01", "ru", true)).toBe("1 июля");
    const week = ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
    expect(week.map((d) => fmtPlanDay(d, "uz").split(", ")[1])).toEqual(["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"]);
  });

  it("never shows a browser's raw month code", () => {
    for (let m = 1; m <= 12; m++) for (const lang of ["uz", "ru", "en"]) expect(fmtPlanDay(`2026-${String(m).padStart(2, "0")}-15`, lang)).not.toMatch(/M\d|undefined/);
  });
});
