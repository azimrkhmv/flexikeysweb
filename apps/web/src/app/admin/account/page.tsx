"use client";

import { notify } from "@/components/Toasts";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button, Card, Field, Input, PageHeader, Select, useAction } from "@/components/ui";
import { SignInCard } from "@/features/auth/SignInCard";
import { api, sel, useDb } from "@/lib/api";
import { LANGS, useLang, useT, type Lang } from "@/lib/i18n";

/**
 * The admin's own account (B160): the name shown in the menu, the interface language, and signing out everywhere.
 * No "delete my account": staff accounts are managed by an admin (Users). Same texts as the parent's Account page.
 */
export default function AdminAccount() {
  const t = useT();
  const [lang, setLang] = useLang();
  const router = useRouter();
  const me = sel.me(useDb());
  const [name, setName] = useState(me?.name ?? "");
  const save = useAction(api.updateMe);
  if (!me) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={t("parent.account.title")} />
      <Card>
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if ((await save.run({ name: name.trim() })) !== undefined) notify.ok(t("parent.saved"));
          }}
        >
          <Field label={t("parent.account.name")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="name" />
          </Field>
          <Field label={t("parent.account.phone")}>
            <Input value={me.email ?? me.phone ?? "—"} readOnly disabled />
          </Field>
          <Field label={t("parent.account.uiLang")}>
            <Select
              value={lang}
              onChange={(e) => {
                const l = e.target.value as Lang;
                setLang(l);
                save.run({ uiLang: l });
              }}
            >
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {t(`lang.${l}`)}
                </option>
              ))}
            </Select>
          </Field>
          {save.error && <p role="alert" className="text-sm font-semibold text-primary">{save.error}</p>}
          <Button type="submit" pending={save.pending}>
            {t("common.save")}
          </Button>
        </form>
      </Card>

      <SignInCard me={me} accountPath="/admin/account" />

      <Card className="space-y-3">
        <h2 className="text-lg font-extrabold">{t("parent.account.sessions")}</h2>
        <p className="text-sm text-muted">{t("parent.account.sessionsHint")}</p>
        <Button
          variant="outline"
          onClick={async () => {
            await api.logoutAll(); // every device (POST /me/logout-all)
            router.replace("/login");
          }}
        >
          <LogOut className="size-4" aria-hidden /> {t("parent.account.logoutAll")}
        </Button>
      </Card>
    </div>
  );
}
