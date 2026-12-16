import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/schema";
import { retryRead } from "./client";
import { http, limitFor, LIMIT_MS, LONG_LIMIT_MS, pagePattern, putFile, reportSlowLoad, upload } from "./http";

// B169: every request ends, and always with an ApiError that has a message.

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => (e instanceof ApiError ? e.code : `not an ApiError: ${e}`));
/** A server that never answers; it stops when the request is given up, as a browser does. */
const silent = (_: unknown, init?: RequestInit) =>
  new Promise<Response>((_res, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));

const fetchMock = vi.fn<(url: unknown, init?: RequestInit) => Promise<Response>>();
const urls = () => fetchMock.mock.calls.map(([url]) => String(url).replace("/api/v1", ""));

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("time limits", () => {
  it("gives up after 20 s with ApiError(timeout), stops the request and does not send it again", async () => {
    fetchMock.mockImplementation(silent);
    const result = code(http("POST", "/children/c1/intake/1/finish", {}));
    await vi.advanceTimersByTimeAsync(LIMIT_MS - 1);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBe("timeout");
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("covers reading the body too", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: () => new Promise(() => {}) } as unknown as Response);
    const result = code(http("GET", "/me"));
    await vi.advanceTimersByTimeAsync(LIMIT_MS);
    expect(await result).toBe("timeout");
  });

  it("covers a token refresh that gets no answer, and the next request can refresh again", async () => {
    vi.stubGlobal("document", { cookie: "fk_csrf=x" });
    fetchMock.mockImplementation((url, init) => (String(url).endsWith("/auth/refresh") ? silent(url, init) : Promise.resolve(json(401, { title: "unauthorized" }))));
    const result = code(http("GET", "/me"));
    await vi.advanceTimersByTimeAsync(LIMIT_MS);
    expect(await result).toBe("timeout");

    let fresh = false;
    fetchMock.mockImplementation(async (url) => {
      if (String(url).endsWith("/auth/refresh")) {
        fresh = true;
        return json(200, {});
      }
      return fresh ? json(200, { id: "u" }) : json(401, { title: "unauthorized" });
    });
    expect(await http("GET", "/me")).toEqual({ id: "u" });
  });

  it("gives files, and the addresses that wait for the AI, 120 s", async () => {
    for (const [method, path] of [
      ["POST", "/children/c1/assistant/messages"],
      ["GET", "/children/c1/weekly-summary"],
      ["GET", "/children/c1/plan-explanation?lang=uz"],
      ["PUT", "/therapist/children/c1/form"],
    ])
      expect(limitFor(method, path), path).toBe(LONG_LIMIT_MS);
    for (const [method, path] of [["GET", "/children/c1/assistant/messages"], ["GET", "/therapist/children/c1/form"], ["POST", "/children/c1/intake/1/finish"], ["GET", "/me"]])
      expect(limitFor(method, path), path).toBe(LIMIT_MS);

    fetchMock.mockImplementation(silent);
    const file = new Blob(["x"]);
    const results = [code(putFile("https://storage/x", file, "video/mp4")), code(upload("POST", "/x", file, "x"))];
    const done = vi.fn();
    void Promise.any(results).then(done);
    await vi.advanceTimersByTimeAsync(LONG_LIMIT_MS - 1);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await Promise.all(results)).toEqual(["timeout", "timeout"]);
  });

  it("leaves no timer behind after an answer", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    await http("GET", "/children");
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("no connection", () => {
  it("is ApiError(network), also when the body is cut off", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await code(http("GET", "/me"))).toBe("network");
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.reject(new TypeError("terminated")) } as unknown as Response);
    expect(await code(http("GET", "/me"))).toBe("network");
  });

  it("keeps the server's own errors", async () => {
    fetchMock.mockResolvedValueOnce(json(409, { title: "round_finished" }));
    expect(await code(http("PUT", "/children/c1/intake/1", {}))).toBe("round_finished");
    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 502 }));
    expect(await code(http("GET", "/me"))).toBe("generic");
  });
});

describe("retryRead", () => {
  const fails = (c: string) => [0, 1, 2, 3].filter((n) => retryRead(n, new ApiError(c))).length;
  it("asks once more after a time limit, twice after other failures, never when the server said no", () => {
    expect(fails("timeout")).toBe(1);
    expect(fails("network")).toBe(2);
    expect(fails("generic")).toBe(2);
    for (const c of ["unauthorized", "not_found", "forbidden"]) expect(fails(c)).toBe(0);
  });
});

describe("the slow-loading report", () => {
  it("sends the page without ids, dates or the query", async () => {
    expect(pagePattern("/parent/child/0f8c2c1e-7b1d-4c3e-9a55-1f2e3d4c5b6a?tab=plan#x")).toBe("/parent/child/[id]");
    expect(pagePattern("/parent/plan/0f8c2c1e-7b1d-4c3e-9a55-1f2e3d4c5b6a/2026-12-15")).toBe("/parent/plan/[id]/[id]");
    expect(pagePattern("/parent/children/new?child=abc")).toBe("/parent/children/new");
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    reportSlowLoad("/parent/child/c1", 8000.4);
    await vi.advanceTimersByTimeAsync(0);
    expect(urls()).toEqual(["/client-log"]);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ kind: "slow_load", path: "/parent/child/[id]", ms: 8000 });
  });

  it("never fails for the page", async () => {
    const lost = vi.fn();
    process.on("unhandledRejection", lost);
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(() => reportSlowLoad("/parent", 8000)).not.toThrow();
    await vi.advanceTimersByTimeAsync(0);
    vi.useRealTimers();
    await new Promise((r) => setTimeout(r, 5));
    process.off("unhandledRejection", lost);
    expect(lost).not.toHaveBeenCalled();
  });
});
