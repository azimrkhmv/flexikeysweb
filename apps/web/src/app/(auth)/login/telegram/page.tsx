"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Mail, UserPlus } from "lucide-react";
import { notify } from "@/components/Toasts";
import { Button, Field, Input, Spinner, useAction, useErrorText } from "@/components/ui";
import { handToOpener } from "@/features/auth/loginWindow";
import { afterSignIn } from "@/features/auth/PhoneFlow";
import { AuthTitle, FormError, FormNote } from "@/features/auth/parts";
import { api, ApiError } from "@/lib/api";
import type { TelegramFinished } from "@/lib/api/auth";
import { useLang, useT } from "@/lib/i18n";

/** How long the page waits for the server before it offers "Try again" (never an endless spinner). */
const FINISH_TIMEOUT_MS = 20_000;

class TimedOut extends Error {}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimedOut()), ms);
    p.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

type View = "working" | "choice" | "email" | "expired" | "slow" | "error";

/**
 * Back from Telegram (B168): /login/telegram?ticket=… The server kept who Telegram said this is under the ticket; a
 * same-site POST /auth/telegram/finish now signs in (the session cookies can't be set on Telegram's redirect).
 */
export default function TelegramTicketPage() {
  const t = useT();
  const errText = useErrorText();
  const router = useRouter();
  const [lang] = useLang();
  // Read after mounting (the server's HTML has no address bar): the same first render on both sides, no hydration error.
  const [ticket, setTicket] = useState<string | null>(null);
  const [view, setView] = useState<View>("working");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  /** Where /login continues (next, invite), without the ticket. */
  const loginHref = () => {
    const q = new URLSearchParams(window.location.search);
    q.delete("ticket");
    return `/login${q.size ? `?${q}` : ""}`;
  };

  const finish = async (opts: { create?: boolean; linked?: boolean } = {}, ticketNow = ticket) => {
    if (!ticketNow) return setView("expired");
    setView("working");
    setError(null);
    let r: TelegramFinished;
    try {
      const invite = new URLSearchParams(window.location.search).get("invite");
      r = await withTimeout(api.telegramFinish(ticketNow, lang, { create: opts.create, invite }), FINISH_TIMEOUT_MS);
    } catch (e) {
      if (e instanceof TimedOut) return setView("slow");
      if (e instanceof ApiError && e.code === "telegram_expired") return setView("expired");
      setError(errText(e));
      return setView("error");
    }
    if (r.needsChoice) {
      setName(r.name);
      return setView("choice");
    }
    if (opts.linked) notify.ok(t("auth.tg.linked"));
    // Sign-up not finished (details) or an admin's authenticator code: /login shows that step for the signed-in person.
    if (await afterSignIn(r.user, router.replace)) router.replace(loginHref());
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true; // once, also under React's double effects in development
    const fromAddress = new URLSearchParams(window.location.search).get("ticket");
    const whole = window.location.pathname + window.location.search;
    window.history.replaceState(null, "", loginHref().replace("/login", "/login/telegram")); // the ticket leaves the address bar
    setTicket(fromAddress);
    void handToOpener(window, whole).then(() => finish({}, fromAddress)); // in the small window the page behind goes on
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for the ticket in the address
  }, []);

  if (view === "working") return <Spinner label={t("auth.tg.signingIn")} />;

  if (view === "expired" || view === "slow" || view === "error")
    return (
      <>
        <AuthTitle title={t("auth.tg.title")} />
        <div className="space-y-4">
          <FormError>{view === "expired" ? t("auth.tg.expired") : view === "slow" ? t("auth.tg.slow") : error}</FormError>
          {view !== "expired" && (
            <Button size="lg" className="w-full" onClick={() => void finish()}>
              {t("auth.tg.retry")}
            </Button>
          )}
          <Button size="lg" variant={view === "expired" ? "primary" : "outline"} className="w-full" onClick={() => router.replace(loginHref())}>
            {t("auth.back")}
          </Button>
        </div>
      </>
    );

  if (view === "email") return <EmailOnce onSignedIn={() => finish({ linked: true })} onBack={() => setView("choice")} />;

  return (
    <>
      <AuthTitle title={t("auth.tg.welcome", { name: name || "👋" })} />
      <div className="grid gap-3">
        <Button size="lg" className="w-full" onClick={() => void finish({ create: true })}>
          <UserPlus className="size-5" aria-hidden /> {t("auth.tg.new")}
        </Button>
        <Button size="lg" variant="outline" className="w-full" onClick={() => setView("email")}>
          <Mail className="size-5" aria-hidden /> {t("auth.tg.haveEmail")}
        </Button>
      </div>
    </>
  );
}

/** "I already have an account with email": the email code once, then Telegram is attached to that account. */
function EmailOnce({ onSignedIn, onBack }: { onSignedIn: () => Promise<void>; onBack: () => void }) {
  const t = useT();
  const [lang] = useLang();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<{ demoCode: string } | null>(null);
  const send = useAction(api.requestCode);
  const verify = useAction(api.verifyCode);
  return (
    <>
      <AuthTitle title={t("auth.phone.title")} lead={t("auth.tg.emailLead")} />
      {!sent ? (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await send.run(email, lang);
            if (r) setSent({ demoCode: r.demoCode });
          }}
        >
          <Field label={t("auth.phone.number")}>
            <Input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@gmail.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <FormError>{send.error}</FormError>
          <Button type="submit" size="lg" className="w-full" pending={send.pending}>
            {t("auth.phone.send")}
          </Button>
        </form>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await verify.run(email, code, lang)) await onSignedIn(); // now signed in: finish attaches Telegram
          }}
        >
          <p className="text-sm text-muted">{t("auth.phone.sentTo", { phone: email.trim().toLowerCase() })}</p>
          {sent.demoCode ? <FormNote>{t("auth.phone.demoCode", { code: sent.demoCode })}</FormNote> : <p className="text-xs text-muted">{t("auth.phone.spam")}</p>}
          <Field label={t("auth.phone.code")}>
            <Input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          </Field>
          <FormError>{verify.error}</FormError>
          <Button type="submit" size="lg" className="w-full" pending={verify.pending}>
            {t("auth.phone.verify")}
          </Button>
        </form>
      )}
      <button type="button" className="mt-4 text-sm font-bold text-primary hover:underline" onClick={onBack}>
        {t("common.back")}
      </button>
    </>
  );
}
