import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { levelSender, SEND_AFTER } from "./levelSender";

// B239: presses on − and + become one change, in order, and a failed save says so.
describe("levelSender", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("sends only the last of several quick presses", async () => {
    const send = vi.fn(async () => {});
    const done = vi.fn();
    const s = levelSender(send, done);
    for (const n of [4, 5, 6]) {
      s.press(n);
      await vi.advanceTimersByTimeAsync(SEND_AFTER - 100);
    }
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(send.mock.calls).toEqual([[6]]);
    expect(done.mock.calls).toEqual([[]]);
  });

  it("a slow answer never overtakes a newer press, and is not the end", async () => {
    const order: string[] = [];
    const answers: (() => void)[] = [];
    const send = vi.fn((level: number | null) => {
      order.push(`sent ${level}`);
      return new Promise<void>((ok) => answers.push(ok));
    });
    const done = vi.fn(() => order.push("done"));
    const s = levelSender(send, done);
    s.press(4);
    await vi.advanceTimersByTimeAsync(SEND_AFTER);
    s.press(null);
    await vi.advanceTimersByTimeAsync(SEND_AFTER);
    expect(order).toEqual(["sent 4"]); // the second waits for the first answer
    answers[0]();
    await vi.advanceTimersByTimeAsync(0);
    expect(order).toEqual(["sent 4", "sent null"]);
    answers[1]();
    await vi.advanceTimersByTimeAsync(0);
    expect(order).toEqual(["sent 4", "sent null", "done"]);
  });

  it("says when a save failed, and drops what was pressed on top of it", async () => {
    const send = vi.fn(async (level: number | null) => {
      if (level === 5) throw new Error("no net");
    });
    const done = vi.fn();
    const s = levelSender(send, done);
    s.press(5);
    s.flush();
    s.press(6);
    await vi.advanceTimersByTimeAsync(SEND_AFTER * 2);
    expect(send.mock.calls).toEqual([[5]]);
    expect(done).toHaveBeenCalledExactlyOnceWith(expect.any(Error));
    s.press(4);
    await vi.advanceTimersByTimeAsync(SEND_AFTER);
    expect(send.mock.calls).toEqual([[5], [4]]);
    expect(done).toHaveBeenLastCalledWith();
  });

  it("leaving the page sends at once, and only if something was pressed", async () => {
    const send = vi.fn(async () => {});
    const s = levelSender(send, () => {});
    s.flush();
    expect(send).not.toHaveBeenCalled();
    s.press(2);
    s.flush();
    await vi.advanceTimersByTimeAsync(SEND_AFTER);
    expect(send.mock.calls).toEqual([[2]]);
  });
});
