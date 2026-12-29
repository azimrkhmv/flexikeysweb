import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fmtDate, fmtList, fmtPlanDay, fmtWeekday } from "./format";

// B246: Chrome has no Uzbek words. It shows "2026 M12 31", "31, Thu" and lists without "va"; Edge and Node do not.
describe("Uzbek dates and lists, in Chrome too", () => {
  afterEach(() => void vi.restoreAllMocks());
  const chrome = () => {
    for (const f of ["toLocaleString", "toLocaleDateString"] as const) vi.spyOn(Date.prototype, f).mockReturnValue("2026 M12 31");
    vi.spyOn(Intl, "ListFormat").mockImplementation(() => {
      throw new Error("asked the browser for an Uzbek list");
    });
  };

  it("a date in its four styles", () => {
    chrome();
    const here = new Date(2026, 11, 31, 14, 5).toISOString();
    expect(fmtDate(here, "uz")).toBe("31-dek, 2026");
    expect(fmtDate(here, "uz", "dayMonth")).toBe("31-dek");
    expect(fmtDate(here, "uz", "dateTime")).toBe("31-dek, 14:05");
    expect(fmtDate("2026-12-31T09:05:00Z", "uz", "visit")).toBe("Pay, 31-dek, 14:05"); // Tashkent time
    expect(fmtDate("2026-12-30T19:00:00Z", "uz", "visit")).toBe("Pay, 31-dek, 00:00"); // already the next day there
    expect(fmtDate(undefined, "uz")).toBe("—");
  });

  it("every month and every day of the week", () => {
    chrome();
    const months = Array.from({ length: 12 }, (_, m) => fmtDate(new Date(2026, m, 5, 12).toISOString(), "uz", "dayMonth"));
    expect(months).toEqual(["5-yan", "5-fev", "5-mar", "5-apr", "5-may", "5-iyn", "5-iyl", "5-avg", "5-sen", "5-okt", "5-noy", "5-dek"]);
    const week = ["28", "29", "30", "31"].map((d) => fmtWeekday(`2026-12-${d}`, "uz")).concat(["01", "02", "03"].map((d) => fmtWeekday(`2027-01-${d}`, "uz")));
    expect(week).toEqual(["28, Dush", "29, Sesh", "30, Chor", "31, Pay", "1, Jum", "2, Shan", "3, Yak"]);
  });

  it("a list ends in \"va\"", () => {
    chrome();
    expect([[], ["diqqat"], ["diqqat", "xotira"], ["diqqat", "xotira", "mantiq"]].map((x) => fmtList(x, "uz"))).toEqual(["", "diqqat", "diqqat va xotira", "diqqat, xotira va mantiq"]);
  });

  it("English and Russian still come from the browser", () => {
    expect(fmtDate("2026-12-31T09:05:00Z", "ru")).toBe("31 дек. 2026 г.");
    expect(fmtDate("2026-12-31T09:05:00Z", "en")).toBe("Dec 31, 2026");
    expect(fmtList(["внимание", "память", "логика"], "ru")).toBe("внимание, память и логика");
  });

  it("no screen asks the browser for a date or a list by itself", () => {
    const src = resolve(__dirname, "..");
    const own = readdirSync(src, { recursive: true, encoding: "utf-8" }).filter(
      (f) => /\.tsx?$/.test(f) && !/format\.ts$|\.test\.tsx?$/.test(f) && /toLocale(Date|Time)String\((?!"en-CA")|\)\.toLocaleString\(\)|(DateTime|List)Format\(/.test(readFileSync(join(src, f), "utf-8")),
    );
    expect(own).toEqual([]);
  });
});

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
