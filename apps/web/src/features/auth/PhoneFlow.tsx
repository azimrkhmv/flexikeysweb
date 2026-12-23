"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { homeFor } from "@/components/brand";
import { Button, Checkbox, Field, Input, Select, useAction } from "@/components/ui";
import { districtName, REGIONS, regionById, regionName } from "@/content/districts";
import { AuthTitle, FormError, FormNote } from "@/features/auth/parts";
import { verifySecondStep } from "@/features/auth/secondStep";
import { TelegramSignIn, telegramProblem, telegramStartHref, useTelegramOn } from "@/features/auth/telegram";
import { api, DEMO_EMAILS, sel, useDb } from "@/lib/api";
import { applyAccountLang, LANG_NAMES, LANGS, useLangChosen, useT, useLang } from "@/lib/i18n";
import { readRef } from "@/lib/ref";
import { useMounted } from "@/lib/store";
import type { User } from "@/lib/types";

// Spec §4: language first, then sign-in with a code (no passwords), then basic consent with city and district.
// B124: the code goes by email (no SMS provider yet). The "phone" step names are kept from the SMS version.

type Step = "lang" | "phone" | "code" | "details" | "second";

/** Only same-site relative paths — never "//host" or "/\host" (open redirect). */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : null);

const DEMOS = [
  ["parent", DEMO_EMAILS.parent],
  ["therapist", DEMO_EMAILS.therapist],
  ["physio", DEMO_EMAILS.physio],
  ["clinic", DEMO_EMAILS.clinic],
  ["admin", DEMO_EMAILS.admin],
] as const;

/** After any sign-in (email code, Telegram): the step still to do ("details" = sign-up not finished, "second" = an
 *  admin's authenticator code), or null once the person was sent on (`next`, else their home). A therapist's invite
 *  (?invite=…) is accepted on the way. */
export async function afterSignIn(u: User, replace: (href: string) => void): Promise<"details" | "second" | null> {
  applyAccountLang(u.uiLang);
  if (sel.needsSignup(u)) return "details";
  if (u.needsSecondStep) return "second";
  const q = new URLSearchParams(window.location.search);
  const invite = q.get("invite");
  if (invite && u.role === "therapist") await api.acceptInvite(invite).catch(() => {}); // already accepted: fine
  replace(safeNext(q.get("next")) ?? homeFor(u.role));
  return null;
}

export function PhoneFlow({ showDemos }: { showDemos?: boolean }) {
  const t = useT();
  const router = useRouter();
  const db = useDb();
  const me = sel.me(db);
  const chosen = useLangChosen();
  const [lang, setLang] = useLang();
  const mounted = useMounted();
  // Derived until the person moves on, so the saved language (read after hydration) decides the first screen.
  const [picked, setStep] = useState<Step | null>(null);
  const step: Step = picked ?? (me && sel.needsSignup(me) ? "details" : me?.needsSecondStep ? "second" : chosen ? "phone" : "lang");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const send = useAction(api.requestCode);
  const verify = useAction(api.verifyCode);
  const second = useAction(verifySecondStep);

  useEffect(() => {
    if (step !== "code") return;
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, [step]);

  // A therapist's invite link (/login?invite=…, B30): signing in with it accepts the invite in the same step.
  const search = typeof window === "undefined" ? "" : window.location.search;
  const invite = new URLSearchParams(search).get("invite");
  const go = async (u: User) => {
    const left = await afterSignIn(u, router.replace);
    if (left) setStep(left);
  };
  const telegramOn = useTelegramOn();
  const tgProblem = telegramProblem(search); // B168: back from Telegram without signing in
  const requestCode = async (p = email) => {
    const r = await send.run(p, lang);
    if (!r) return false;
    setDemoCode(r.demoCode);
    setResendAt(Date.now() + r.resendAfterMs);
    setNow(Date.now());
    setStep("code");
    return r;
  };
  const busy = send.pending || verify.pending;

  if (!mounted) return null;
  if (step === "lang")
    return (
      <>
        <AuthTitle title={t("auth.phone.langTitle")} />
        <div className="grid gap-3">
          {LANGS.map((l) => (
            <Button
              key={l}
              size="lg"
              variant={l === lang ? "primary" : "outline"}
              className="w-full"
              lang={l}
              onClick={() => {
                setLang(l);
                setStep("phone");
              }}
            >
              {LANG_NAMES[l]}
            </Button>
          ))}
        </div>
      </>
    );

  if (step === "details") return <Details />;
  if (step === "second")
    return (
      <>
        <AuthTitle title={t("auth.second.title")} lead={t("auth.second.lead")} />
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const u = await second.run(code);
            if (u) await go(u);
          }}
        >
          <Field label={t("auth.second.code")}>
            <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          </Field>
          <FormError>{second.error}</FormError>
          <Button type="submit" size="lg" className="w-full" pending={second.pending}>
            {t("auth.phone.verify")}
          </Button>
        </form>
      </>
    );

  return (
    <>
      {step === "phone" && telegramOn ? (
        <AuthTitle title={t("auth.tg.title")} lead={t("auth.tg.lead")} />
      ) : (
        <AuthTitle title={t("auth.phone.title")} lead={t("auth.phone.lead")} />
      )}
      {step === "phone" ? (
        <>
          {telegramOn && (
            <TelegramSignIn href={telegramStartHref({ lang, next: safeNext(new URLSearchParams(search).get("next")), invite })} />
          )}
          {tgProblem && <div className="mb-4"><FormError>{t(tgProblem)}</FormError></div>}
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await requestCode();
            }}
          >
            <Field label={t("auth.phone.number")}>
              <Input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@gmail.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <FormError>{send.error}</FormError>
            {/* With Telegram on top, the email way is the second choice: an outline button (B168). */}
            <Button type="submit" size={telegramOn ? "md" : "lg"} variant={telegramOn ? "outline" : "primary"} className="w-full" pending={send.pending}>
              {t("auth.phone.send")}
            </Button>
          </form>
        </>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await verify.run(email, code, lang, invite ?? undefined);
            if (r) await go(r.user);
          }}
        >
          <p className="text-sm text-muted">{t("auth.phone.sentTo", { phone: email.trim().toLowerCase() })}</p>
          {demoCode ? <FormNote>{t("auth.phone.demoCode", { code: demoCode })}</FormNote> : <p className="text-xs text-muted">{t("auth.phone.spam")}</p>}
          <Field label={t("auth.phone.code")}>
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <FormError>{verify.error ?? send.error}</FormError>
          <Button type="submit" size="lg" className="w-full" pending={verify.pending} disabled={busy}>
            {t("auth.phone.verify")}
          </Button>
          <div className="flex items-center justify-between text-sm font-bold">
            <button type="button" className="text-primary hover:underline" onClick={() => setStep("phone")}>
              {t("auth.phone.change")}
            </button>
            {now < resendAt ? (
              <span className="text-muted">{t("auth.phone.resendIn", { s: Math.ceil((resendAt - now) / 1000) })}</span>
            ) : (
              <button type="button" className="text-primary hover:underline" disabled={busy} onClick={() => requestCode()}>
                {t("auth.phone.resend")}
              </button>
            )}
          </div>
        </form>
      )}

      {showDemos && mounted && new URLSearchParams(search).has("demo") && step === "phone" && (
        <section aria-labelledby="demo-title" className="mt-8 rounded-fk bg-surface-2 p-4">
          <h2 id="demo-title" className="font-extrabold text-ink">{t("auth.demo.title")}</h2>
          <p className="mt-1 text-xs text-muted">{t("auth.phone.demoHint")}</p>
          <ul className="mt-3 space-y-2">
            {DEMOS.map(([role, demoEmail]) => (
              <li key={role} className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-3 py-2">
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">{t(`role.${role}`)}</span>
                  <span className="block truncate text-xs text-muted">{demoEmail}</span>
                </span>
                <Button
                  size="sm"
                  variant="soft"
                  disabled={busy}
                  aria-label={`${t("auth.demo.use")}: ${t(`role.${role}`)}`}
                  onClick={async () => {
                    setEmail(demoEmail);
                    const r = await send.run(demoEmail, lang).catch(() => undefined);
                    const v = r && (await verify.run(demoEmail, r.demoCode, lang));
                    if (v) go(v.user);
                  }}
                >
                  {t("auth.demo.use")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Basic consent + city and district (both required, spec §4). */
function Details() {
  const t = useT();
  const [lang] = useLang();
  const router = useRouter();
  const me = sel.me(useDb());
  const [region, setRegion] = useState(""); // B113: chosen by the parent, never preset
  const [district, setDistrict] = useState("");
  const [name, setName] = useState(me?.name ?? ""); // B168: Telegram's name, the parent can change it
  const [consent, setConsent] = useState(false);
  const save = useAction(api.completeSignup);
  return (
    <>
      <AuthTitle title={t("auth.details.title")} lead={<>{t("auth.details.lead")}<span className="mt-1 block">{t("auth.details.ages")}</span></>} />
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!consent) return save.setError(t("auth.details.mustConsent"));
          if (await save.run({ name, region, district, consent, ref: readRef() })) router.replace("/parent"); // B147: the welcome screen first, not the questionnaire
        }}
      >
        <Field label={t("auth.details.name")}>
          <Input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("auth.details.region")}>
          <Select
            required
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setDistrict("");
            }}
          >
            <option value="" disabled>
              {t("auth.details.pick")}
            </option>
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {regionName(r.id, lang)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("auth.details.district")}>
          <Select required value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="" disabled>
              {t("auth.details.pick")}
            </option>
            {(regionById(region)?.districts ?? []).map((d) => (
              <option key={d} value={d}>
                {districtName(d, lang)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="space-y-1.5">
          <Checkbox checked={consent} onChange={setConsent} label={t("auth.details.consent")} description={t("auth.details.consent.d")} />
          <p className="flex gap-4 px-1 text-xs font-bold">
            {/* Plain links (B134): next/link's prefetch of the marketing pages from here answered 404. */}
            <a href="/terms" target="_blank" className="text-primary hover:underline">{t("nav.terms")}</a>
            <a href="/privacy" target="_blank" className="text-primary hover:underline">{t("privacy.link")}</a>
          </p>
        </div>
        <FormError>{save.error}</FormError>
        <Button type="submit" size="lg" className="w-full" pending={save.pending}>
          {t("auth.details.submit")}
        </Button>
      </form>
    </>
  );
}
