import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { adminApi } from "@/lib/api/admin";
import { aiApi } from "@/lib/api/ai";
import { authApi } from "@/lib/api/auth";
import { billingApi } from "@/lib/api/billing";
import { careApi } from "@/lib/api/care";
import { childrenApi } from "@/lib/api/children";
import { intakeApi } from "@/lib/api/intake";
import { kitsApi } from "@/lib/api/kits";
import { placesApi } from "@/lib/api/places";
import { playApi } from "@/lib/api/play";
import { liveApi } from "./api";

// B126 (founders' test, 29 Nov 2026): live mode must never show "This part isn't connected to the server yet"
// (err.not_available). That text comes only from an api.* call with no live version (lib/api/index.ts), so every
// call a page can make has one, and every address the live code calls exists on the server (apps/api/openapi.json).

/** Calls with no live version on purpose, and why a live page can never reach them. */
const MOCK_ONLY: Record<string, string> = {
  resetDemo: "the demo's reset button; live mode replaces it with a no-op",
  deleteAssignment: "a therapist's recommendation; the new server has none, so no live page lists one to delete (B131)",
};

/** Addresses the server does not have yet, each with its task. Nothing else may be added here. */
const NOT_ON_SERVER_YET: Record<string, string> = {
  "POST /therapist/children/${childId}/notes": "B131",
  "POST /therapist/children/${childId}/goals": "B131",
  "PATCH /therapist/goals/${goalId}": "B131",
  "POST /therapist/children/${childId}/recommendations": "B131",
};

const SRC = path.resolve(__dirname, "..", "..");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !f.endsWith(".test.ts") ? [p] : [];
  });

describe("live mode is connected", () => {
  test("every api call a page can make has a live version", () => {
    const mock = { ...authApi, ...childrenApi, ...intakeApi, ...playApi, ...careApi, ...aiApi, ...billingApi, ...adminApi, ...placesApi, ...kitsApi };
    const missing = Object.keys(mock).filter((k) => !(k in liveApi) && !(k in MOCK_ONLY));
    expect(missing).toEqual([]);
  });

  test("the live code never answers 'not connected'", () => {
    const live = files(path.join(SRC, "lib", "live")).map((f) => readFileSync(f, "utf8"));
    expect(live.filter((t) => t.includes('"not_available"'))).toEqual([]);
  });

  test("every address the live code calls exists on the server", () => {
    const spec = JSON.parse(readFileSync(path.join(SRC, "..", "..", "api", "openapi.json"), "utf8")) as { paths: Record<string, Record<string, unknown>> };
    const known = Object.entries(spec.paths).map(([p, ops]) => ({
      re: new RegExp(`^${p.replace("/api/v1", "").replace(/\{[^}]+\}/g, "[^/]+")}$`),
      methods: Object.keys(ops).map((m) => m.toUpperCase()),
    }));
    const call = /http(?:<[^>]*>)?\(\s*"(GET|POST|PUT|PATCH|DELETE)",\s*[`"]([^`"]+)[`"]/g;
    const dead: string[] = [];
    for (const f of files(SRC)) {
      for (const [, method, raw] of readFileSync(f, "utf8").matchAll(call)) {
        const url = raw.replace(/\$\{[^}]*\}/g, "x").split("?")[0];
        if (!known.some((k) => k.re.test(url) && k.methods.includes(method)) && !NOT_ON_SERVER_YET[`${method} ${raw}`]) dead.push(`${path.relative(SRC, f)}: ${method} ${raw}`);
      }
    }
    expect(dead).toEqual([]);
  });
});
