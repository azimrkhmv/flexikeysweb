// Telegram's page in a small window over ours. The window comes back to our own address; there it gives that address to
// the page that opened it, which goes on by itself, and the window is closed. Same site and same browser only.

const KIND = "fk-login";

type Parent = Pick<Window, "open" | "screenX" | "screenY" | "outerWidth" | "outerHeight" | "addEventListener" | "removeEventListener" | "setInterval" | "clearInterval"> & {
  location: Pick<Location, "origin" | "assign">;
};
type Child = Pick<Window, "opener" | "setTimeout"> & { location: Pick<Location, "origin"> };

/** Only our own sign-in pages. */
export const isLoginPath = (path: unknown): path is string => typeof path === "string" && /^\/login(\/telegram)?(\?|$)/.test(path);

/** False when the browser blocked the window. `onClosed`: the person closed it without finishing. */
export function openLoginWindow(win: Parent, href: string, onClosed: () => void): boolean {
  const [w, h] = [550, 650];
  const left = Math.round(win.screenX + Math.max(0, (win.outerWidth - w) / 2));
  const top = Math.round(win.screenY + Math.max(0, (win.outerHeight - h) / 2));
  const child = win.open(href, "fk_login", `popup,width=${w},height=${h},left=${left},top=${top}`);
  if (!child) return false;
  child.focus();
  const stop = () => {
    win.clearInterval(timer);
    win.removeEventListener("message", onMessage);
  };
  const onMessage = (e: MessageEvent) => {
    if (e.origin !== win.location.origin || e.source !== child || e.data?.kind !== KIND || !isLoginPath(e.data.path)) return;
    stop();
    child.close();
    win.location.assign(e.data.path);
  };
  const timer = win.setInterval(() => {
    if (!child.closed) return;
    stop();
    onClosed();
  }, 500);
  win.addEventListener("message", onMessage);
  return true;
}

/** In the small window: give `path` to the page behind it, which then closes this window. Resolves when nobody took it
 *  (no such page, or it has moved on), and this window goes on by itself. */
export async function handToOpener(win: Child, path: string, waitMs = 600): Promise<void> {
  if (!win.opener) return;
  try {
    win.opener.postMessage({ kind: KIND, path }, win.location.origin);
  } catch {
    return;
  }
  await new Promise<void>((resolve) => win.setTimeout(resolve, waitMs));
}
