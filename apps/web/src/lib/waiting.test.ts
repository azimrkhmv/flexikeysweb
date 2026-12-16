import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchWait, type WaitStage } from "./waiting";

// B169: a spinner is never alone for more than 8 seconds.
describe("watchWait", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("says the wait is long at 8 s and offers the home page at 20 s, once each", () => {
    const seen: WaitStage[] = [];
    watchWait((s) => seen.push(s));
    vi.advanceTimersByTime(7_999);
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual(["slow"]);
    vi.advanceTimersByTime(11_999);
    expect(seen).toEqual(["slow"]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual(["slow", "home"]);
    vi.advanceTimersByTime(600_000);
    expect(seen).toEqual(["slow", "home"]);
  });

  it("says nothing when the page came in time", () => {
    const seen: WaitStage[] = [];
    const stop = watchWait((s) => seen.push(s));
    vi.advanceTimersByTime(5_000);
    stop();
    vi.advanceTimersByTime(60_000);
    expect(seen).toEqual([]);
  });
});
