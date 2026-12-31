"use client";

import { GoogleMark } from "@/features/auth/parts";
import { appHasGoogle, appVersion } from "@/lib/nativeApp";
import { useT } from "@/lib/i18n";

// Continue with Google (B231). A plain link to the server, which sends the browser on to Google's page, like Telegram's
// (telegram.tsx): no Google script and no frame on our pages.

/** Only on the real site, only when the server has Google on, and not in an Android app before 1.1.0: Google refuses to
 *  sign anyone in inside an app's web view ("disallowed_useragent"). Newer ones open its page in a browser tab (B232). */
export function showGoogle(live: boolean, methods: { google: boolean } | null | undefined, app = appVersion()): boolean {
  return live && !!methods?.google && (!app || appHasGoogle(app));
}

/** GET /api/v1/auth/google/start?… */
export function googleStartHref(p: { lang: string; next?: string | null; invite?: string | null }, app = appVersion()): string {
  const q = new URLSearchParams({ lang: p.lang });
  if (p.next) q.set("next", p.next);
  if (p.invite) q.set("invite", p.invite);
  if (app) q.set("app", "1"); // the server then hands Google's answer from the browser to the app
  return `/api/v1/auth/google/start?${q}`;
}

export function GoogleSignIn({ href }: { href: string }) {
  const t = useT();
  return (
    <a
      href={href}
      className="inline-flex h-14 w-full items-center justify-center gap-3 rounded-full border border-line bg-surface px-4 text-center text-lg leading-tight max-[350px]:gap-2 max-[350px]:px-2 max-[350px]:text-base font-extrabold text-ink transition hover:brightness-95 focus-visible:outline-offset-4"
    >
      <GoogleMark /> {t("auth.google.button")}
    </a>
  );
}

const PROBLEMS = {
  cancelled: "auth.google.cancelled",
  failed: "auth.google.failed",
  unavailable: "auth.google.unavailable",
  use_email: "auth.google.useEmail",
} as const;

/** ?google=… on /login, back from Google without signing in: the calm message to show, or null. */
export function googleProblem(search: string): (typeof PROBLEMS)[keyof typeof PROBLEMS] | null {
  const code = new URLSearchParams(search).get("google") ?? "";
  return Object.hasOwn(PROBLEMS, code) ? PROBLEMS[code as keyof typeof PROBLEMS] : null;
}
