import { describe, expect, it } from "vitest";
import { seed } from "./seed";
import { childRows, familyForNewChild, purgeChild } from "./guards";
import { sel } from "./selectors";
import { isHealthQuestion } from "@/content/questionnaire";

describe("sel.assignmentsFor", () => {
  it("drops a therapist's recommendations once the parent revokes the link", () => {
    const db = seed();
    const fromTherapist = () => sel.assignmentsFor(db, "ch_ali").filter((a) => a.kind === "therapist");
    expect(fromTherapist()).toHaveLength(1);
    db.careLinks.find((l) => l.id === "cl_link1")!.status = "revoked";
    expect(fromTherapist()).toHaveLength(0);
  });
});

describe("sel.access", () => {
  it("is the single authorization rule: owner, linked therapist, nobody else", () => {
    const db = seed();
    expect(sel.access(db, "u_parent", "ch_ali")).toBe("owner");
    expect(sel.access(db, "u_therapist", "ch_ali")).toBe("therapist");
    expect(sel.access(db, "u_parent2", "ch_ali")).toBeNull();
    expect(sel.access(db, "u_therapist", "ch_madina")).toBeNull(); // invited, not accepted
  });
});

describe("assignments never bypass the gates (FR-CUR-4)", () => {
  it("explains mastery and plan locks, and an assignment changes neither", () => {
    const db = seed();
    expect(sel.lockReason(db, "ch_ali", "animals")).toBeNull(); // open
    expect(sel.lockReason(db, "ch_ali", "body")).toEqual({ kind: "mastery", after: "transport" }); // seeded therapist task
    expect(sel.assignmentsFor(db, "ch_ali").some((a) => a.levelId === "body")).toBe(true);
    // Jasur: free plan, no school or therapist link → level 5 needs the plan, even when assigned.
    expect(sel.lockReason(db, "ch_other", "family")).toEqual({ kind: "plan" });
    db.assignments.push({ id: "x", kind: "therapist", byUserId: "u_therapist", childId: "ch_other", levelId: "family", note: "", createdAt: "" });
    expect(sel.lockReason(db, "ch_other", "family")).toEqual({ kind: "plan" });
  });
});

describe("families (B2)", () => {
  it("a child belongs to a family: every member sees it, only the owner may change it, at most 3 children", () => {
    const db = seed();
    db.familyMembers.push({ familyId: "fam_1", userId: "u_parent2", role: "helper" });
    expect(sel.childrenOf(db, "u_parent2").map((c) => c.id).sort()).toEqual(["ch_ali", "ch_madina", "ch_other"]);
    expect(sel.access(db, "u_parent2", "ch_ali")).toBe("helper"); // daily use only, never the owner (B27)
    expect(sel.familyOwner(db, "fam_1")).toBe("u_parent");

    expect(familyForNewChild(db, "u_parent")).toBe("fam_1"); // 2 children: a 3rd is fine
    db.children.push({ ...db.children[0], id: "ch_third" });
    expect(() => familyForNewChild(db, "u_parent")).toThrow("too_many_children");
    expect(familyForNewChild(db, "u_therapist")).not.toBe("fam_1"); // no family yet: one is made
  });

  it("the plan is the own family's if it has a child, else the helped family's, else the own one's", () => {
    const db = seed();
    expect(sel.familyOf(db, "u_parent2")).toBe("fam_2");
    db.familyMembers.push({ familyId: "fam_1", userId: "u_parent2", role: "helper" });
    expect(sel.familyOf(db, "u_parent2")).toBe("fam_2"); // helps, and has a child of their own
    db.children = db.children.filter((c) => c.familyId !== "fam_2");
    expect(sel.familyOf(db, "u_parent2")).toBe("fam_1"); // a helper whose own family is empty
    expect(sel.ownFamily(db, "u_parent2")).toBe("fam_2"); // so never the owner of the plan they see
    db.familyMembers = db.familyMembers.filter((m) => m.role === "owner");
    expect(sel.familyOf(db, "u_parent2")).toBe("fam_2"); // a new parent, no child yet
    expect(sel.familyOf(db, "u_therapist")).toBeNull();
  });
});

describe("parts not loaded yet (B169)", () => {
  const db = { ...seed(), pending: { c1: ["plan"], family: ["family-plan"] }, failed: { c1: ["chat"] } };

  it("says here, pending or failed for what a block needs", () => {
    expect(sel.parts(db, "c1", ["rounds"])).toBe("here");
    expect(sel.parts(db, "c1", ["rounds", "plan"])).toBe("pending");
    expect(sel.parts(db, "c1", ["plan", "chat"])).toBe("failed"); // "Try again" at once, not after the slow part
    expect(sel.parts(db, "another", ["plan"])).toBe("here");
  });

  it("the demo has everything at once", () => {
    expect(sel.parts(seed(), "ch_ali", ["plan", "answers"])).toBe("here");
    expect(sel.familyPlanUnknown(seed())).toBe(false);
  });

  it("shows no lock while Free or Pro is not known", () => {
    const free = { ...seed(), familyPlans: [] };
    const child = free.children[0].id;
    expect(sel.isPro(free, child)).toBe(false);
    expect(sel.isPro({ ...free, pending: { family: ["family-plan"] } }, child)).toBe(true);
    expect(sel.isPro({ ...free, failed: { family: ["family-plan"] } }, child)).toBe(true);
  });
});

describe("sel.healthAgain (B186)", () => {
  // The health consent was taken back and given again: its answers are gone, the round is open, the plan has games only.
  const again = () => {
    const db = seed();
    const round = sel.intakeRound(db, "ch_ali")!;
    round.completedAt = undefined;
    db.intakeAnswers = db.intakeAnswers.filter((a) => !(a.childId === "ch_ali" && isHealthQuestion(a.questionId)));
    if (!sel.hasConsent(db, "ch_ali", "health")) db.consents.push({ id: "h", childId: "ch_ali", scope: "health", version: "v", grantedBy: "u_parent", grantedAt: "2026-12-01T00:00:00Z" });
    const plan = sel.roadmap(db, "ch_ali")!;
    plan.exercisesAllowed = false;
    return { db, round, plan };
  };

  it("asks for the health questions, and the games plan stays with its round", () => {
    const { db, round } = again();
    expect(sel.healthAgain(db, "ch_ali")).toBe(true);
    expect(sel.planRound(db, "ch_ali")?.round).toBe(round.round);
    // Answered but the round is not finished yet: still games only, and not because of a doctor.
    db.intakeAnswers.push({ childId: "ch_ali", round: round.round, questionId: "P9", value: "no" } as (typeof db.intakeAnswers)[number]);
    expect(sel.healthAgain(db, "ch_ali")).toBe(true);
  });

  it("does not ask without the consent, after the round is finished, or when the plan has exercises", () => {
    const off = again();
    off.db.consents.filter((c) => c.childId === "ch_ali" && c.scope === "health").forEach((c) => (c.withdrawnAt = "2026-12-02T00:00:00Z"));
    expect(sel.healthAgain(off.db, "ch_ali")).toBe(false);
    const done = again();
    done.round.completedAt = "2026-12-02T00:00:00Z";
    expect(sel.healthAgain(done.db, "ch_ali")).toBe(false);
    const full = again();
    full.plan.exercisesAllowed = true;
    expect(sel.healthAgain(full.db, "ch_ali")).toBe(false);
  });
});

describe("sel.questionsSkipped (B260)", () => {
  const skipped = () => {
    const db = seed();
    const round = sel.intakeRound(db, "ch_ali")!;
    Object.assign(round, { questionnaire: "2026-10-16", completedAt: undefined });
    db.intakeAnswers = db.intakeAnswers.filter((a) => a.childId !== "ch_ali");
    db.consents = db.consents.filter((c) => !(c.childId === "ch_ali" && c.scope === "health"));
    const plan = sel.roadmap(db, "ch_ali")!;
    Object.assign(plan, { quick: true, exercisesAllowed: false });
    return { db, round, plan };
  };
  it("a games plan with questions still open, with or without the health consent", () => {
    const { db } = skipped();
    expect(sel.questionsSkipped(db, "ch_ali")).toBe(true);
    db.consents.push({ id: "h", childId: "ch_ali", scope: "health", version: "v", grantedBy: "u_parent", grantedAt: "2026-12-01T00:00:00Z" });
    expect(sel.questionsSkipped(db, "ch_ali")).toBe(true);
  });
  it("not for a plan with exercises, a finished round, the older questions, or answers that are not here yet", () => {
    const full = skipped();
    full.plan.exercisesAllowed = true;
    expect(sel.questionsSkipped(full.db, "ch_ali")).toBe(false);
    const done = skipped();
    done.round.completedAt = "2026-12-02T00:00:00Z";
    expect(sel.questionsSkipped(done.db, "ch_ali")).toBe(false);
    const old = skipped();
    old.round.questionnaire = "p41";
    expect(sel.questionsSkipped(old.db, "ch_ali")).toBe(false);
    const { db } = skipped();
    expect(sel.questionsSkipped({ ...db, pending: { ch_ali: ["answers"] } }, "ch_ali")).toBe(false);
  });
});

describe("sel.planDayOn", () => {
  it("a paused day is not missed: the plan moves forward one day", () => {
    const db = seed();
    const plan = sel.roadmap(db, "ch_ali")!;
    const start = Date.parse(plan.startDate);
    const date = (n: number) => new Date(start + n * 86_400_000).toISOString().slice(0, 10);
    expect(sel.planDayOn(db, "ch_ali", date(2))).toBe(2);
    db.pausedDays.push({ childId: "ch_ali", roadmapId: plan.id, date: date(2) });
    expect(sel.planDayOn(db, "ch_ali", date(1))).toBe(1);
    expect(sel.planDayOn(db, "ch_ali", date(2))).toBe("paused");
    expect(sel.planDayOn(db, "ch_ali", date(3))).toBe(2); // yesterday's plan day comes today
    expect(sel.planDayOn(db, "ch_ali", date(28))).toBe(27); // the plan ends one day later
    expect(sel.planDayOn(db, "ch_ali", date(29))).toBeNull();
    expect(sel.planDayOn(db, "ch_ali", date(-1))).toBeNull();
  });
});

// B53: deleting a child leaves no row with its id, and the download holds every kind "Everything we store" counts.
describe("a child's data: delete and download", () => {
  it("covers every table, the newer ones too", () => {
    const db = seed();
    const at = new Date().toISOString();
    db.tasksDone.push({ id: "t", childId: "ch_ali", roadmapId: "r", day: 0, videoId: "v", at } as (typeof db.tasksDone)[number]);
    db.dailyAnswers.push({ childId: "ch_ali", questionId: "q", date: "2026-10-01", value: 1, at });
    db.feedbackClips.push({ id: "c", childId: "ch_ali", exerciseId: "E01", at });
    db.clipReplies.push({ id: "r", childId: "ch_ali", clipId: "c", therapistId: "u_therapist", text: "ok", at });
    db.playTime.push({ childId: "ch_ali", date: "2026-10-01", seconds: 60 });
    const rows = childRows(db, "ch_ali");
    for (const kind of ["tasksDone", "dailyAnswers", "feedbackClips", "clipReplies", "playTime", "consents", "wallets"]) expect(rows).toHaveProperty(kind);
    purgeChild(db, "ch_ali");
    expect(JSON.stringify(db)).not.toContain('"childId":"ch_ali"');
    expect(sel.child(db, "ch_ali")).toBeFalsy();
  });
});
