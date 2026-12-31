// The Android app (B213, apps/app) opens this website and adds "FlexiKeysApp/1.2.3" to the browser's name. Everything
// the website does differently inside the app starts here.

/** Google Play's page of the app: opens the Play Store app when the phone has it. */
export const STORE_URL = "https://play.google.com/store/apps/details?id=org.flexikeys.app";

/** The app's version, or null in a normal browser. */
export function appVersion(userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent): string | null {
  return /\bFlexiKeysApp\/(\d+\.\d+\.\d+)\b/.exec(userAgent)?.[1] ?? null;
}

/** 1.9.0 is older than 1.10.0. */
function older(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] < y[i];
}

/** "Continue with Google" works in this app (B232): before 1.1.0 it could not open Google's page outside its web view. */
export const appHasGoogle = (version: string) => !older(version, "1.1.0");

/** GET /app/config (B180): "must" = this version no longer works, "can" = a newer one is in the store. */
export function updateState(version: string | null, c: { minAppVersion: string; latestAppVersion: string }): "must" | "can" | null {
  if (!version) return null;
  if (older(version, c.minAppVersion)) return "must";
  return older(version, c.latestAppVersion) ? "can" : null;
}

type SaveFile = { save(file: { name: string; type: string; text: string }): Promise<{ saved: boolean }> };
/** The app's own "save a file" (SaveFile.java), or null in a browser: a web view cannot download what a page made. */
export function appSaveFile(): SaveFile | null {
  return (globalThis as { Capacitor?: { Plugins?: { SaveFile?: SaveFile } } }).Capacitor?.Plugins?.SaveFile ?? null;
}
