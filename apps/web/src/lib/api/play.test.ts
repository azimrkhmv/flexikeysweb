import { beforeEach, describe, expect, it } from "vitest";
import { LEVEL_BY_ID } from "@/content/levels";
import { skillLevel } from "../skill";
import { createTryLog } from "../tries";
import { api, DEMO_EMAILS, dbStore, sel } from "./index";

async function asParent() {
  const { demoCode } = await api.requestCode(DEMO_EMAILS.parent);
  await api.verifyCode(DEMO_EMAILS.parent, demoCode, "en");
}
/** Ali in child mode on the parent's device. */
async function asAli() {
  await asParent();
  await api.startChildMode("ch_ali");
}

// The mock server enforces the level gate itself — a client (or an assignment) can't play a sleeping level.
describe("api.completeActivity", () => {
  beforeEach(async () => {
    api.resetDemo();
    await asAli();
  });

  it("rejects activities of a level the child hasn't unlocked, even when it is assigned", async () => {
    const session = await api.startSession("touch");
    await expect(api.completeActivity(session, "body", LEVEL_BY_ID.body.activities[0].id)).rejects.toMatchObject({ code: "level_locked" });
  });

  it("still rewards activities of an open level", async () => {
    const session = await api.startSession("touch");
    const r = await api.completeActivity(session, "animals", LEVEL_BY_ID.animals.activities[1].id);
    expect(r.stars).toBeGreaterThan(0);
  });
});

// No consent recorded = no consent (never assumed): child mode waits until the parent gives it.
describe("api.startChildMode without a core consent record", () => {
  beforeEach(async () => {
    api.resetDemo();
    await asParent();
    dbStore.set((db) => ({ ...db, consents: db.consents.filter((c) => c.childId !== "ch_ali") })); // e.g. a mobile-app profile
  });

  it("refuses and explains, then works once the parent consents", async () => {
    await expect(api.startChildMode("ch_ali")).rejects.toMatchObject({ code: "consent_missing" });
    expect(sel.childAuth(dbStore.get())).toBeNull();
    await api.setConsent("ch_ali", "core", true);
    await expect(api.startChildMode("ch_ali")).resolves.toBe(true);
  });
});

// B14: tries come in batches through the offline queue; a batch sent again (a retry) is stored once.
describe("api.saveTries", () => {
  beforeEach(async () => {
    api.resetDemo();
    await asAli();
  });

  it("stores each try once, access events included as access events", async () => {
    const add = createTryLog({ childId: "ch_ali", sessionId: "s1", startedAt: Date.now(), access: "touch" });
    const at = { levelId: "animals", activityId: LEVEL_BY_ID.animals.activities[0].id };
    const batch = [add({ ...at, t: 1, type: "accidental_tap" })!, add({ ...at, t: 2, type: "select", correct: true })!];
    await api.saveTries("ch_ali", batch);
    await api.saveTries("ch_ali", batch); // the retry
    const saved = dbStore.get().tries;
    expect(saved).toHaveLength(2);
    expect(saved.map((x) => [x.accessEvent, x.outcome])).toEqual([[true, "skipped"], [false, "correct"]]);
    await expect(api.saveTries("ch_madina", batch)).rejects.toMatchObject({ code: "not_found" }); // only the playing child
  });
});

// B17: clean tries move the skill level of their area; access events never do (product rule 5).
describe("skill levels from tries", () => {
  beforeEach(async () => {
    api.resetDemo();
    await asAli();
    dbStore.set((db) => ({ ...db, skills: [], skillSnapshots: [], areaTiers: [] })); // Ali without the demo's skill history
  });

  it("a right answer raises θ, an access event changes nothing", async () => {
    const add = createTryLog({ childId: "ch_ali", sessionId: "s1", startedAt: Date.now(), access: "touch" });
    const findSame = LEVEL_BY_ID.fruits.activities.find((a) => a.kind === "find_same")!;
    const at = { levelId: "fruits", activityId: findSame.id };
    const before = sel.skills(dbStore.get(), "ch_ali").attention;
    await api.saveTries("ch_ali", [add({ ...at, t: 1, type: "accidental_tap" })!, add({ ...at, t: 2, type: "debounced" })!]);
    expect(sel.skills(dbStore.get(), "ch_ali").attention).toEqual(before);
    await api.saveTries("ch_ali", [add({ ...at, t: 3, type: "select", correct: true })!]);
    const after = sel.skills(dbStore.get(), "ch_ali").attention;
    expect(after.n).toBe(1);
    expect(after.theta).toBeGreaterThan(before.theta);
  });

  // B83 (games spec §3.2): Sprout opens after 20 clean tries with 85% success on Seed's last step; never closes.
  it("opens the next tier by success, as the server does", async () => {
    const add = createTryLog({ childId: "ch_ali", sessionId: "s1", startedAt: Date.now(), access: "touch" });
    const at = { activityId: "find_same-skill", tier: 1, step: 3 };
    expect(sel.tiers(dbStore.get(), "ch_ali").attention).toBe(1);
    await api.saveTries("ch_ali", [add({ ...at, t: 0, type: "accidental_tap" })!, ...Array.from({ length: 19 }, (_, i) => add({ ...at, t: i + 1, type: "select", correct: true })!)]);
    expect(sel.tiers(dbStore.get(), "ch_ali").attention).toBe(1);
    await api.saveTries("ch_ali", [add({ ...at, t: 30, type: "select", correct: true })!]);
    expect(sel.tiers(dbStore.get(), "ch_ali")).toMatchObject({ attention: 2, memory: 1 });
    await api.saveTries("ch_ali", Array.from({ length: 30 }, (_, i) => add({ ...at, tier: 1, step: 1, t: 40 + i, type: "select", correct: false })!));
    expect(sel.tiers(dbStore.get(), "ch_ali").attention).toBe(2);
  });

  it("opens a tier at once after two right answers above the open one (the starting test, B233)", async () => {
    const add = createTryLog({ childId: "ch_ali", sessionId: "s1", startedAt: Date.now(), access: "touch" });
    const at = { activityId: "odd_one_out-skill", tier: 3, step: 1 };
    await api.saveTries("ch_ali", [add({ ...at, t: 1, type: "select", correct: true })!]);
    expect(sel.tiers(dbStore.get(), "ch_ali").attention).toBe(1);
    await api.saveTries("ch_ali", [add({ ...at, t: 2, type: "select", correct: true })!]);
    expect(sel.tiers(dbStore.get(), "ch_ali").attention).toBe(3);
  });

  // B89 (games spec §8): this week's snapshot after each batch; a level from 10 clean tries; access never, speed closed.
  it("keeps this week's snapshot and shows a level from 10 clean tries, as the server does", async () => {
    const add = createTryLog({ childId: "ch_ali", sessionId: "s1", startedAt: Date.now(), access: "touch" });
    const at = { activityId: "card_pairs-skill", tier: 1, step: 2 };
    const memory = () => sel.skillProgress(dbStore.get(), "ch_ali").find((p) => p.area === "memory")!;
    expect(sel.skillProgress(dbStore.get(), "ch_ali").map((p) => p.area)).toEqual(["attention", "memory", "flexibility", "reasoning", "literacy", "numeracy"]);
    await api.saveTries("ch_ali", Array.from({ length: 9 }, (_, i) => add({ ...at, t: i, type: "select", correct: true })!));
    expect(memory()).toMatchObject({ level: null, best: null, now: { activityId: "card_pairs-skill", tier: 1, step: 2 } });
    await api.saveTries("ch_ali", [add({ ...at, t: 20, type: "accidental_tap" })!, add({ ...at, t: 21, type: "select", correct: true })!]);
    const m = memory();
    expect(m.level).toBe(skillLevel(sel.skills(dbStore.get(), "ch_ali").memory.theta));
    expect(m.weeks.at(-1)!.level).toBe(m.level);
    expect(dbStore.get().skillSnapshots).toHaveLength(1); // one row per area and week, written again
    const therapist = sel.skillProgress(dbStore.get(), "ch_ali", true).find((p) => p.area === "memory")!;
    expect([therapist.tries, therapist.accessEvents]).toEqual([11, 1]);
    // Live mode: the server's answer wins, tiers and Speed included.
    const live = [{ ...m, area: "speed" as const, topTier: 3 }];
    dbStore.set((db) => ({ ...db, skillProgress: { ch_ali: live } }));
    expect(sel.skillProgress(dbStore.get(), "ch_ali")).toBe(live);
    expect([sel.speedOpen(dbStore.get(), "ch_ali"), sel.tiers(dbStore.get(), "ch_ali").speed]).toEqual([true, 3]);
  });
});
