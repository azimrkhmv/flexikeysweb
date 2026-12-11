"use client";

import { Send } from "lucide-react";
import { useEffect } from "react";
import { notify } from "@/components/Toasts";
import { Button, Card, useAction } from "@/components/ui";
import { telegramStartHref, useTelegramOn } from "@/features/auth/telegram";
import { api } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import type { User } from "@/lib/types";

/** Account page (B168): how this person signs in. Email (or a dash), and Telegram: linked as @name with Unlink, or a
 *  "Link Telegram" link (the server sends them to Telegram and back here with ?tg=linked|taken). */
export function SignInCard({ me, accountPath }: { me: User; accountPath: string }) {
  const t = useT();
  const [lang] = useLang();
  const telegramOn = useTelegramOn();
  const unlink = useAction(api.unlinkTelegram);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const tg = q.get("tg");
    if (tg !== "linked" && tg !== "taken" && tg !== "cancelled" && tg !== "failed" && tg !== "unavailable") return;
    if (tg === "linked") notify.ok(t("auth.tg.linked"));
    else notify.error(t(tg === "taken" ? "auth.tg.taken" : `auth.tg.${tg}`));
    q.delete("tg");
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  }, [t]);

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-extrabold">{t("account.signin.title")}</h2>
      <dl className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="font-bold text-ink">{t("account.signin.email")}</dt>
          <dd className="truncate text-muted">{me.email || "—"}</dd>
        </div>
        {(telegramOn || me.telegramLinked) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <dt className="flex items-center gap-2 font-bold text-ink">
              <Send className="size-4" aria-hidden /> {t("account.tg.label")}
            </dt>
            <dd className="flex items-center gap-3">
              {me.telegramLinked ? (
                <>
                  <span className="text-muted">{me.telegramUsername ? t("account.tg.linkedAs", { name: `@${me.telegramUsername}` }) : t("account.tg.linkedNoName")}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    pending={unlink.pending}
                    onClick={async () => {
                      if (await unlink.run()) notify.ok(t("account.tg.unlinked"));
                    }}
                  >
                    {t("account.tg.unlink")}
                  </Button>
                </>
              ) : (
                <>
                  <span className="text-muted">{t("account.tg.notLinked")}</span>
                  <a href={telegramStartHref({ lang, link: true, next: accountPath })} className="inline-flex h-9 items-center rounded-full bg-primary-soft px-3 text-sm font-bold text-primary hover:brightness-95">
                    {t("account.tg.link")}
                  </a>
                </>
              )}
            </dd>
          </div>
        )}
      </dl>
      {unlink.error && <p role="alert" className="text-sm font-semibold text-primary">{unlink.error}</p>}
    </Card>
  );
}
