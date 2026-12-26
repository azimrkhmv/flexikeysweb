import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handToOpener, isLoginPath, openLoginWindow } from "./loginWindow";

const origin = "https://flexikeys.org";

function page() {
  const child = { closed: false, focus: vi.fn(), close: vi.fn() };
  const listeners = new Set<(e: unknown) => void>();
  const win = {
    open: vi.fn((): unknown => child),
    screenX: 0,
    screenY: 0,
    outerWidth: 1200,
    outerHeight: 900,
    addEventListener: (_: string, f: (e: unknown) => void) => listeners.add(f),
    removeEventListener: (_: string, f: (e: unknown) => void) => listeners.delete(f),
    setInterval: (f: () => void, ms: number) => setInterval(f, ms) as unknown as number,
    clearInterval: (n: number) => clearInterval(n),
    location: { origin, assign: vi.fn() },
  };
  const send = (e: object) => listeners.forEach((f) => f({ origin, source: child, data: { kind: "fk-login", path: "/login/telegram?ticket=x" }, ...e }));
  const open = (onClosed = vi.fn()) => openLoginWindow(win as unknown as Parameters<typeof openLoginWindow>[0], "/start", onClosed);
  return { child, listeners, win, send, open };
}

describe("the small login window", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("closes and the page behind it goes on", () => {
    const p = page();
    expect(p.open()).toBe(true);
    p.send({});
    expect(p.win.location.assign).toHaveBeenCalledWith("/login/telegram?ticket=x");
    expect(p.child.close).toHaveBeenCalled();
    expect(p.listeners.size).toBe(0);
  });

  it("listens to nobody else", () => {
    const p = page();
    p.open();
    p.send({ origin: "https://evil.example" });
    p.send({ source: {} });
    p.send({ data: { kind: "fk-login", path: "https://evil.example/login" } });
    p.send({ data: null });
    expect(p.win.location.assign).not.toHaveBeenCalled();
  });

  it("says when the person closed it, and when it was blocked", () => {
    const p = page();
    const onClosed = vi.fn();
    p.open(onClosed);
    p.child.closed = true;
    vi.advanceTimersByTime(600);
    expect(onClosed).toHaveBeenCalledOnce();
    p.win.open.mockReturnValue(null);
    expect(p.open()).toBe(false);
  });

  it("only our sign-in pages", () => {
    for (const ok of ["/login", "/login?tg=failed", "/login/telegram?ticket=x"]) expect(isLoginPath(ok), ok).toBe(true);
    for (const bad of ["//evil.example", "/login.evil", "/admin", "javascript:1", 5, null]) expect(isLoginPath(bad), String(bad)).toBe(false);
  });

  it("goes on alone when no page takes the answer", async () => {
    const win = { opener: null as unknown, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms) as unknown as number, location: { origin } };
    await handToOpener(win as Parameters<typeof handToOpener>[0], "/login"); // no page behind: no waiting
    const postMessage = vi.fn();
    win.opener = { postMessage };
    const done = handToOpener(win as Parameters<typeof handToOpener>[0], "/login?tg=failed");
    await vi.advanceTimersByTimeAsync(600);
    await done;
    expect(postMessage).toHaveBeenCalledWith({ kind: "fk-login", path: "/login?tg=failed" }, origin);
  });
});
