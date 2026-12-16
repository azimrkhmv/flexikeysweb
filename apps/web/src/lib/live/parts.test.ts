import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FAMILY, keysOf, needsOf, partStates, PER_CHILD, type PartState, type PerChild } from "./parts";

const here: PartState = { has: true, error: false };
const coming: PartState = { has: false, error: false };
const broken: PartState = { has: false, error: true };
const states = (over: Partial<Record<PerChild, PartState>>, answers: PartState[] = []) => partStates((k) => over[k] ?? here, answers);

describe("needsOf (B169)", () => {
  it("home asks for at most 6 addresses before its content for a family with one child", () => {
    const n = needsOf("/parent");
    expect(2 + n.now.length + (n.familyNow?.length ?? 0)).toBeLessThanOrEqual(6); // 2 = /me and /children
    const all = [...n.now, ...(n.later ?? [])];
    for (const part of ["chat", "chats", "bookings", "shares", "cards", "inUse"]) expect(all).not.toContain(part);
  });

  it("a child's pages read only that child", () => {
    expect(needsOf("/parent/child/c1").child).toBe("c1");
    expect(needsOf("/parent/plan/c1/2026-12-15").child).toBe("c1");
    expect(needsOf("/parent/plan").child).toBeUndefined();
  });

  it("the questions start from saved answers", () => {
    expect(needsOf("/parent/children/new").now).toEqual(expect.arrayContaining(["plan", "rounds", "answers", "consents"]));
  });

  it("a playing child's data only, on any address", () => {
    expect(needsOf("/play", "c1")).toEqual({ child: "c1", now: ["progress", "access", "cards"], familyNow: ["family-plan"] });
    expect(needsOf("/play").now).toEqual([]);
    expect(needsOf("/login").now).toEqual([]);
  });

  it("a page nobody listed gets everything, so its blocks never wait for ever", () => {
    expect(needsOf("/parent/something-new").now).toEqual(expect.arrayContaining([...PER_CHILD, "answers"]));
  });

  it("every parent page's own blocks ask only for parts its address loads", () => {
    const APP = path.resolve(__dirname, "..", "..", "app", "parent");
    const pages = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? pages(path.join(dir, f)) : f === "page.tsx" ? [path.join(dir, f)] : []));
    for (const file of pages(APP)) {
      const address = `/parent/${path.relative(APP, path.dirname(file)).split(path.sep).join("/")}`.replace(/\/$/, "");
      const n = needsOf(address);
      const loaded: string[] = [...n.now, ...(n.later ?? []), ...(n.familyNow ?? []), ...(n.familyLater ?? [])];
      const asked = [...readFileSync(file, "utf8").matchAll(/(?:parts=\{|sel\.parts\(db, [^,]+, )\[([^\]]+)\]/g)].flatMap((m) => m[1].split(",").map((s) => s.trim().replaceAll('"', "")));
      for (const part of asked) expect(loaded, `${address} waits for "${part}"`).toContain(part);
    }
  });
});

describe("partStates", () => {
  it("a plan is known only together with its round", () => {
    expect(states({ rounds: coming }).pending).toEqual(["rounds", "plan", "answers"]);
    expect(states({ plan: coming }).pending).toEqual(["plan"]);
    expect(states({ rounds: broken }).failed).toEqual(["rounds", "plan", "answers"]);
  });

  it("answers are known only when every round's are", () => {
    expect(states({}).pending).toEqual([]); // no round yet: there are none
    expect(states({}, [here, coming]).pending).toEqual(["answers"]);
    expect(states({}, [here, broken]).failed).toEqual(["answers"]);
  });

  it("what was read once stays when reading it again fails", () => {
    expect(states({ plan: { has: true, error: true } })).toEqual({ pending: [], failed: [] });
  });
});

describe("keysOf", () => {
  it("names the cache keys behind a part", () => {
    expect(keysOf("c1", "plan")).toEqual([["plan", "c1"], ["rounds", "c1"]]);
    expect(keysOf("c1", "chat")).toEqual([["chat", "c1"]]);
    expect(keysOf(FAMILY, "family-plan")).toEqual([["family-plan"]]);
  });
});
