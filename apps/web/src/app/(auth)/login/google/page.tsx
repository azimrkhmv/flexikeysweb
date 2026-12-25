"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Spinner, useErrorText } from "@/components/ui";
import { afterSignIn } from "@/features/auth/PhoneFlow";
import { AuthTitle, FormError } from "@/features/auth/parts";
import { api, ApiError } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";

/**
 * Back from Google (B231): /login/google?ticket=… The server kept the email Google gave under the ticket; a same-site
 * POST /auth/google/finish now signs in (the session cookies can't be set on Google's redirect). The request has its own
 * time limit (lib/live/http.ts), so the spinner always ends.
 */
export default function GoogleTicketPage() {
  const t = useT();
  const errText = useErrorText();
  const router = useRouter();
  const [lang] = useLang();
  const ticket = useRef<string | null>(null);
  const started = useRef(false);
  const [failed, setFailed] = useState<{ text: string; retry: boolean } | null>(null);

  /** Where /login continues (next, invite), without the ticket. */
  const loginHref = () => {
    const q = new URLSearchParams(window.location.search);
    q.delete("ticket");
    return `/login${q.size ? `?${q}` : ""}`;
  };

  const finish = async () => {
    setFailed(null);
    try {
      const r = await api.googleFinish(ticket.current ?? "", lang);
      // Sign-up not finished (details) or an admin's authenticator code: /login shows that step for the signed-in person.
      if (await afterSignIn(r.user, router.replace)) router.replace(loginHref());
    } catch (e) {
      setFailed({ text: errText(e), retry: !(e instanceof ApiError && e.code === "telegram_expired") });
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true; // once, also under React's double effects in development
    ticket.current = new URLSearchParams(window.location.search).get("ticket");
    window.history.replaceState(null, "", loginHref().replace("/login", "/login/google")); // the ticket leaves the address bar
    void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for the ticket in the address
  }, []);

  if (!failed) return <Spinner label={t("auth.tg.signingIn")} />;
  return (
    <>
      <AuthTitle title={t("auth.tg.title")} />
      <div className="space-y-4">
        <FormError>{failed.text}</FormError>
        {failed.retry && (
          <Button size="lg" className="w-full" onClick={() => void finish()}>
            {t("auth.tg.retry")}
          </Button>
        )}
        <Button size="lg" variant={failed.retry ? "outline" : "primary"} className="w-full" onClick={() => router.replace(loginHref())}>
          {t("auth.back")}
        </Button>
      </div>
    </>
  );
}
