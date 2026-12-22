import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { seed } from "@/lib/api/seed";
import { sel } from "@/lib/api/selectors";
import { fmtUzs, needsPayReminder, OFFER } from "./offer";

describe("the offer (B114)", () => {
  const ends = "2026-12-01T10:00:00.000Z";
  it("gives the first 14 days of Pro for free (B216)", () => {
    expect(OFFER).toEqual({ freeDays: 14, priceUzs: 299_000, periodMonths: 3 });
    const now = Date.parse("2026-11-01T10:00:00Z");
    const db = (at: string) => ({ ...seed(), familyPlans: [{ familyId: "f", trialStartedAt: at }] });
    const first = sel.familyPlan(db("2026-11-01T10:00:00.000Z"), "f", now);
    expect([first.plan, first.trial, first.trialEndsAt]).toEqual(["pro", true, "2026-11-15T10:00:00.000Z"]);
    expect(sel.familyPlan(db("2026-10-18T11:00:00.000Z"), "f", now).plan).toBe("pro"); // the last hour of day 14
    expect(sel.familyPlan(db("2026-10-18T09:00:00.000Z"), "f", now).plan).toBe("free");
  });

  it("reminds only after the free days and only when unpaid", () => {
    const during = Date.parse("2026-11-20T00:00:00Z");
    const after = Date.parse("2026-12-02T00:00:00Z");
    expect(needsPayReminder(ends, undefined, during)).toBe(false);
    expect(needsPayReminder(ends, undefined, after)).toBe(true);
    expect(needsPayReminder(ends, "2027-03-01T00:00:00Z", after)).toBe(false);
    expect(needsPayReminder(ends, "2026-12-01T00:00:00Z", after)).toBe(true); // paid time over
    expect(needsPayReminder(undefined, undefined, after)).toBe(false);
  });

  it("reminds a family that paid by hand and never had free days, once the paid time is over", () => {
    const after = Date.parse("2026-12-02T00:00:00Z");
    expect(needsPayReminder(undefined, ends, after)).toBe(true);
    expect(needsPayReminder(undefined, "2027-03-01T00:00:00Z", after)).toBe(false);
    expect(needsPayReminder("2026-12-10T00:00:00Z", ends, after)).toBe(false); // still in the free days
  });

  it("writes sums with spaces", () => expect(fmtUzs(299000)).toBe("299 000"));
});

// Spec 5.1: nothing about payment on child screens (the child area as in messages/areas.test.ts).
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : /\.tsx?$/.test(f) ? [join(dir, f)] : []));

describe("child screens", () => {
  it("never import the offer, the reminder or the Help button", () => {
    const src = join(__dirname, "..");
    const child = ["app/play", "app/demo", "features/play", "features/activities"].flatMap((d) => files(join(src, d)));
    expect(child.length).toBeGreaterThan(10);
    const offenders = child.filter((f) => /content\/offer|features\/parent\/Offer|features\/marketing\/OfferLine|["'`](offer|pay)\.|help\.button/.test(readFileSync(f, "utf-8")));
    expect(offenders).toEqual([]);
  });
});
