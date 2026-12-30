"use client";

import { Send } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { TELEGRAM_BUTTON } from "@/content/pictureColors";
import { api, LIVE } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { handToOpener, openLoginWindow } from "./loginWindow";

// Log in with Telegram (B168). A plain link to the server, which sends the browser on to Telegram's confirm page
// (OpenID Connect + PKCE): no Telegram script and no frame on our pages (security-headers.ts stays as it is).

/** The Telegram button shows only on the real site (not the demo) and only when the server has Telegram on. */
export function showTelegram(live: boolean, methods: { telegram: boolean } | null | undefined): boolean {
  return live && !!methods?.telegram;
}

/** Asks the server once which sign-in buttons to show. Null in the demo and until the answer comes. */
export function useAuthMethods() {
  const [methods, setMethods] = useState<Awaited<ReturnType<typeof api.authMethods>> | null>(null);
  useEffect(() => {
    if (!LIVE) return;
    let live = true;
    api
      .authMethods()
      .then((m) => live && setMethods(m))
      .catch(() => {}); // no answer: no button, the email sign-in still works
    return () => {
      live = false;
    };
  }, []);
  return methods;
}

export const useTelegramOn = () => showTelegram(LIVE, useAuthMethods());

/** GET /api/v1/auth/telegram/start?… — `link` while signed in links Telegram to this account. */
export function telegramStartHref(p: { lang: string; next?: string | null; invite?: string | null; link?: boolean }): string {
  const q = new URLSearchParams({ lang: p.lang });
  if (p.next) q.set("next", p.next);
  if (p.invite) q.set("invite", p.invite);
  if (p.link) q.set("link", "1");
  return `/api/v1/auth/telegram/start?${q}`;
}

/** On /login and /signup, under Google's. On a computer Telegram opens in a small window and this page stays. On a
 *  phone a second window is only one more tab to get lost in, so it stays a plain link there. */
export function TelegramSignIn({ href }: { href: string }) {
  const t = useT();
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    // Back on /login inside the small window, cancelled or refused: the page behind it shows the message.
    if (telegramProblem(window.location.search)) void handToOpener(window, window.location.pathname + window.location.search);
  }, []);
  const open = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    // A blocked window: the link works as before.
    if (openLoginWindow(window, href, () => setWaiting(false))) {
      e.preventDefault();
      setWaiting(true);
    }
  };
  return (
    <div className="space-y-2">
      <a
        href={href}
        onClick={open}
        className="inline-flex h-14 w-full items-center justify-center gap-3 rounded-full px-4 text-center text-lg leading-tight max-[350px]:gap-2 max-[350px]:px-2 max-[350px]:text-base font-extrabold transition hover:brightness-95 focus-visible:outline-offset-4"
        style={TELEGRAM_BUTTON}
      >
        <Send className="size-5 shrink-0" aria-hidden /> {t("auth.tg.button")}
      </a>
      <p className="text-center text-xs text-muted" aria-live="polite">
        {t(waiting ? "auth.tg.waiting" : "auth.tg.hint")}
      </p>
    </div>
  );
}

/** "or", between the Telegram and Google buttons and the email sign-in. */
export function OrLine() {
  const t = useT();
  return (
    <div className="flex items-center gap-3 pt-2 text-xs font-bold uppercase text-muted" aria-hidden>
      <span className="h-px flex-1 bg-line" />
      {t("auth.tg.or")}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** ?tg=… on /login after Telegram (cancelled, failed, unavailable): the calm message to show, or null. */
export function telegramProblem(search: string): "auth.tg.cancelled" | "auth.tg.failed" | "auth.tg.unavailable" | null {
  const tg = new URLSearchParams(search).get("tg");
  return tg === "cancelled" ? "auth.tg.cancelled" : tg === "failed" ? "auth.tg.failed" : tg === "unavailable" ? "auth.tg.unavailable" : null;
}
