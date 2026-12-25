"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { homeFor } from "@/components/brand";
import { Button, Checkbox, Field, Input, Select, useAction } from "@/components/ui";
import { districtName, REGIONS, regionById, regionName } from "@/content/districts";
import { AuthTitle, FormError, FormNote } from "@/features/auth/parts";
import { verifySecondStep } from "@/features/auth/secondStep";
import { GoogleSignIn, googleProblem, googleStartHref, showGoogle } from "@/features/auth/google";
import { OrLine, showTelegram, TelegramSignIn, telegramProblem, telegramStartHref, useAuthMethods } from "@/features/auth/telegram";
import { api, DEMO_EMAILS, LIVE, sel, useDb } from "@/lib/api";
import { applyAccountLang, LANG_NAMES, LANGS, useLangChosen, useT, useLang } from "@/lib/i18n";
import { readRef } from "@/lib/ref";
import { useMounted } from "@/lib/store";
import type { User } from "@/lib/types";

// Spec §4: language first, then sign-in with a code (no passwords), then basic consent with city and district.
// B124: the code goes by email (no SMS provider yet). The "phone" step names are kept from the SMS version.

type Step = "lang" | "phone" | "code" | "details" | "second";

/** Only same-site relative paths — never "//host" or "/\host" (open redirect). */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : null);

/** /login?demo (the parent) or /login?demo=therapist, physio, clinic, admin: signs in to that demo account at once.
 *  No page lists the demo accounts (Bekzod, 23 Dec 2026). */
const demoOf = (search: string) => {
  const role = new URLSearchParams(search).get("demo");
  return role === null ? undefined : (DEMO_EMAILS as Record<string, string>)[role || "parent"];
};

/** After any sign-in (email code, Telegram, Google): the step still to do ("details" = sign-up not finished, "second" = an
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

export function PhoneFlow({ demos }: { demos?: boolean }) {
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
  const methods = useAuthMethods();
  const telegramOn = showTelegram(LIVE, methods);
  const googleOn = showGoogle(LIVE, methods);
  const buttons = telegramOn || googleOn;
  const problem = telegramProblem(search) ?? googleProblem(search); // B168, B231: back without signing in
  const from = { lang, next: safeNext(new URLSearchParams(search).get("next")), invite };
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

  const demo = demos && mounted ? demoOf(search) : undefined;
  const started = useRef(false);
  useEffect(() => {
    if (!demo || started.current) return;
    started.current = true;
    void (async () => {
      const r = await send.run(demo, lang);
      const v = r && (await verify.run(demo, r.demoCode, lang));
      if (v) await go(v.user);
    })();
    // once: the address does not change while the page is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  if (!mounted || (demo && !send.error && !verify.error)) return null;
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
      {step === "phone" && buttons ? (
        <AuthTitle title={t("auth.tg.title")} lead={t("auth.buttons.lead")} />
      ) : (
        <AuthTitle title={t("auth.phone.title")} lead={t("auth.phone.lead")} />
      )}
      {step === "phone" ? (
        <>
          {problem && <div className="mb-4"><FormError>{t(problem)}</FormError></div>}
          {buttons && (
            <div className="mb-5 space-y-3">
              {telegramOn && <TelegramSignIn href={telegramStartHref(from)} />}
              {googleOn && <GoogleSignIn href={googleStartHref(from)} />}
              <OrLine />
            </div>
          )}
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
            {/* With Telegram or Google on top, the email way is the second choice: an outline button (B168). */}
            <Button type="submit" size={buttons ? "md" : "lg"} variant={buttons ? "outline" : "primary"} className="w-full" pending={send.pending}>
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
  const [name, setName] = useState(me?.name ?? ""); // B168: Telegram's or Google's name, the parent can change it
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
