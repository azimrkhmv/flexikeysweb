"use client";

// Client-side registration of the marketing strings (a server-side import never reaches the browser).
import "@/messages/public";
import {
  CalendarDays, Check, ChevronRight, CirclePlay, CircleX, ClipboardList, Download, EyeOff, Hand, Hospital, House, MapPin, Pointer,
  ShieldCheck, Sparkles, Sprout, Stethoscope, Target, Timer, Video, type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { LandingShine } from "@/components/effects/LandingShine";
import { Mascot } from "@/components/Mascot";
import { Chip, LinkButton, TONES, type Tone } from "@/components/ui";
import { OfferLine } from "@/features/marketing/OfferLine";
import { SectionTitle } from "@/features/marketing/chrome";
import { useT } from "@/lib/i18n";
import { useFixedLook } from "@/lib/appearance";
import type { MascotMood } from "@/lib/types";

const section = "mx-auto max-w-6xl px-4 py-16 sm:py-20";

// B120 (Update 4 spec 9): the game previews are far below the first screen and bring the game pictures with them, so
// they load after the page starts; the space they need is kept, so nothing below them jumps.
const Archetypes = dynamic(() => import("@/features/marketing/archetypes").then((m) => m.Archetypes), {
  ssr: false,
  loading: () => <div aria-hidden className="min-h-[2054px] sm:min-h-[1237px] lg:min-h-[496px]" />,
});

export function HomePage() {
  useFixedLook(); // B116, B137: always Clear sky — soft, light
  return (
    <>
      <Hero />
      <OurHero />
      <Principles />
      <HowItWorks />
      <section className={section} aria-labelledby="arch-title">
        <ArchetypesTitle />
        <Archetypes />
      </section>
      <Audiences />
      <Trust />
      <Closing />
    </>
  );
}

function Hero() {
  const t = useT();
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-12 pt-10 sm:pt-16 lg:grid-cols-[1.1fr_1fr]">
      <div>
        <Chip tone="teal" className="text-sm">{t("mkt.hero.eyebrow")}</Chip>
        <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">{t("mkt.hero.title")}</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{t("mkt.hero.lead")}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {/* B119: the landing page's one Magic UI effect (Cloudy is the other moving thing). */}
          <span className="relative inline-flex rounded-full">
            <LinkButton href="/signup" size="lg" className="w-full">
              {t("nav.signup")}
            </LinkButton>
            <LandingShine />
          </span>
          <LinkButton href="/demo" variant="soft" size="lg">
            <CirclePlay className="size-5" aria-hidden /> {t("mkt.hero.demo")}
          </LinkButton>
        </div>
        <OfferLine className="mt-4" />
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-muted">
          {["mkt.hero.note1", "mkt.hero.note2", "mkt.hero.note3"].map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <Check className="size-4 text-primary" aria-hidden /> {t(k)}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mx-auto w-full max-w-[520px]">
        <div
          className="relative aspect-[5/4] overflow-hidden rounded-fk-lg border border-line shadow-lift"
          style={{ background: "linear-gradient(160deg, var(--sky1) 0%, var(--sky2) 100%)" }}
        >
          <div className="absolute -right-10 -top-10 size-44 rounded-full fk-sunspot" />
          <svg className="absolute inset-x-0 bottom-0 h-1/3 w-full" viewBox="0 0 500 140" preserveAspectRatio="none" aria-hidden>
            <path d="M0 90 Q120 40 250 80 T500 70 V140 H0Z" fill="var(--hill1)" />
            <path d="M0 112 Q150 82 300 110 T500 100 V140 H0Z" fill="var(--hill2)" />
          </svg>
          <span aria-hidden className="absolute bottom-6 left-6 text-3xl">🌿</span>
          <span aria-hidden className="absolute bottom-10 right-8 text-2xl">🌷</span>
          <span aria-hidden className="absolute bottom-4 right-24 text-xl">🌼</span>
          <div aria-hidden className="absolute inset-0 grid place-items-center pt-8">
            <div className="scale-[0.72] sm:scale-100">
              <Mascot mood="wave" size={250} />
            </div>
          </div>
          <p className="absolute left-4 top-5 max-w-[60%] rounded-2xl rounded-bl-sm bg-surface px-4 py-3 text-sm font-bold text-ink shadow-soft sm:left-6 sm:top-6">
            {t("mkt.hero.bubble")}
          </p>
        </div>
        <div className="absolute -bottom-5 left-3 flex items-center gap-2 rounded-2xl bg-surface px-3 py-2.5 text-sm font-bold text-ink shadow-lift sm:left-6">
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-tint">⌨️</span>
          {t("mkt.hero.chip")}
        </div>
        <div className="absolute -right-2 top-[42%] hidden items-center gap-2 rounded-2xl bg-surface px-3 py-2.5 text-sm font-bold text-ink shadow-lift sm:flex">
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-sun-soft">⭐</span>
          {t("mkt.hero.stars")}
        </div>
      </div>
    </section>
  );
}

const MOODS: MascotMood[] = ["calm", "happy", "curious", "sleepy"];

function OurHero() {
  const t = useT();
  return (
    <section className={section} aria-labelledby="hero-title">
      <div className="grid gap-8 rounded-fk-lg border border-line bg-surface p-6 shadow-soft sm:p-10 lg:grid-cols-[1fr_1.5fr] lg:items-center">
        <div>
          <h2 id="hero-title" className="text-3xl font-extrabold text-ink sm:text-4xl">{t("mkt.mascot.title")}</h2>
          <p className="mt-3 text-lg leading-relaxed text-muted">{t("mkt.mascot.lead")}</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {MOODS.map((m) => (
            <li key={m} className="flex flex-col items-center rounded-fk bg-surface-2 px-2 pb-4 pt-3 text-center">
              <div aria-hidden>
                <Mascot mood={m} size={104} float={false} />
              </div>
              <span className="mt-1 font-extrabold text-ink">{t(`mkt.mood.${m}`)}</span>
              <span className="text-xs text-muted">{t(`mkt.mood.${m}_hint`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const PRINCIPLES: [string, LucideIcon, Tone][] = [
  ["timers", Timer, "sky"],
  ["fail", CircleX, "lavender"],
  ["input", Pointer, "teal"],
  ["targets", Target, "leaf"],
  ["gestures", Hand, "sun"],
];

function Principles() {
  const t = useT();
  return (
    <section className={section} aria-labelledby="principles-title">
      <SectionTitle id="principles-title" title={t("mkt.principles.title")} lead={t("mkt.principles.lead")} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {PRINCIPLES.map(([key, Icon, tone]) => (
          <li key={key} className="rounded-fk border border-line bg-surface p-5 shadow-soft">
            <span className={`grid size-12 place-items-center rounded-full ${TONES[tone]}`}>
              <Icon className="size-6" aria-hidden />
            </span>
            <h3 className="mt-4 font-extrabold text-ink">{t(`mkt.p.${key}.t`)}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{t(`mkt.p.${key}.d`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS: [LucideIcon, Tone][] = [
  [ClipboardList, "lavender"],
  [CalendarDays, "leaf"],
  [Video, "teal"],
  [Sprout, "sky"],
];

function HowItWorks() {
  const t = useT();
  return (
    <section className="border-y border-line bg-surface/60" aria-labelledby="how-title">
      <div className={section}>
        <SectionTitle id="how-title" title={t("mkt.how.title")} center />
        <ol className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {STEPS.map(([Icon, tone], i) => (
            <li key={i} className="relative flex flex-col items-center text-center">
              <span className={`grid size-20 place-items-center rounded-full ring-8 ring-surface ${TONES[tone]}`}>
                <Icon className="size-8" aria-hidden />
              </span>
              {i < 3 && <ChevronRight aria-hidden className="absolute -right-5 top-7 hidden size-6 text-muted sm:block" />}
              <span className="mt-4 text-lg font-extrabold text-ink">{t(`mkt.how.s${i + 1}`)}</span>
              <span className="text-sm text-muted">{t(`mkt.how.s${i + 1}d`)}</span>
            </li>
          ))}
        </ol>
        <p className="mx-auto mt-10 flex max-w-xl items-center justify-center gap-2 text-center font-bold text-muted">
          <Sparkles className="size-5 shrink-0 text-primary" aria-hidden /> {t("mkt.how.adaptive")}
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="rounded-fk-lg border border-line bg-surface p-6 shadow-soft sm:p-8">
            <h3 className="text-2xl font-extrabold text-ink">{t("mkt.how.inv.title")}</h3>
            <p className="mt-3 leading-relaxed text-muted">{t("mkt.how.inv.lead")}</p>
            <ul className="mt-5 space-y-3">
              {["a1", "a2", "a3", "a4"].map((k) => (
                <li key={k} className="flex gap-3 font-semibold text-ink">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft">
                    <Check className="size-4 text-primary" aria-hidden />
                  </span>
                  {t(`mkt.how.${k}`)}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-muted">{t("mkt.how.parents")}</p>
          </div>

          <div className="relative overflow-hidden rounded-fk-lg border border-line p-6 shadow-soft sm:p-8" style={{ background: "linear-gradient(160deg, var(--paperSolid) 0%, var(--sky1) 100%)" }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-extrabold text-ink">{t("mkt.how.feed")}</h3>
              <Chip tone="lavender">{t("mkt.how.feedFor")}</Chip>
            </div>
            <ul className="mt-5 space-y-3">
              {(
                [
                  ["keyScale", "adapt.keyScale.more", "sky"],
                  ["dwellMs", "adapt.dwellMs.more", "teal"],
                  ["hintLevel", "adapt.hintLevel.less", "leaf"],
                ] as const
              ).map(([param, key, tone]) => (
                <li key={key} className="rounded-2xl border border-line bg-surface p-4">
                  <Chip tone={tone}>{t(`adapt.param.${param}`)}</Chip>
                  <p className="mt-2 text-sm font-semibold text-ink">{t(key)}</p>
                </li>
              ))}
            </ul>
            <div aria-hidden className="pointer-events-none absolute -bottom-4 -right-4 opacity-90">
              <Mascot mood="calm" size={110} float={false} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ArchetypesTitle() {
  const t = useT();
  return (
    <SectionTitle id="arch-title" title={t("mkt.arch.title")} lead={t("mkt.arch.lead")} />
  );
}

// Families sign up; a therapist is invited by the family, a clinic gets its account from our team: both sign in.
const AUDIENCES: { id: string; icon: LucideIcon; tone: Tone; href: string }[] = [
  { id: "families", icon: House, tone: "peach", href: "/signup" },
  { id: "therapists", icon: Stethoscope, tone: "lavender", href: "/login" },
  { id: "clinics", icon: Hospital, tone: "sky", href: "/login" },
];

function Audiences() {
  const t = useT();
  return (
    <section className={section} aria-labelledby="who-title">
      <SectionTitle id="who-title" title={t("mkt.who.title")} center />
      <div className="grid gap-6 lg:grid-cols-3">
        {AUDIENCES.map(({ id, icon: Icon, tone, href }) => (
          <article key={id} id={id} className="flex scroll-mt-24 flex-col rounded-fk-lg border border-line bg-surface p-6 shadow-soft sm:p-8">
            <span className={`grid size-14 place-items-center rounded-2xl ${TONES[tone]}`}>
              <Icon className="size-7" aria-hidden />
            </span>
            <h3 className="mt-5 text-2xl font-extrabold text-ink">{t(`mkt.${id}.title`)}</h3>
            <p className="mt-2 text-muted">{t(`mkt.${id}.lead`)}</p>
            <ul className="mt-5 flex-1 space-y-3">
              {["b1", "b2", "b3", "b4"].map((b) => (
                <li key={b} className="flex gap-3 text-sm font-semibold text-ink">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  {t(`mkt.${id}.${b}`)}
                </li>
              ))}
            </ul>
            <LinkButton href={href} variant="soft" className="mt-6 self-start">
              {t(`mkt.${id}.cta`)}
            </LinkButton>
          </article>
        ))}
      </div>
    </section>
  );
}

const TRUST: LucideIcon[] = [MapPin, EyeOff, ShieldCheck, Download];

function Trust() {
  const t = useT();
  return (
    <section className={section} aria-labelledby="trust-title">
      <div className="rounded-fk-lg bg-primary-soft/60 p-6 sm:p-10">
        <SectionTitle id="trust-title" title={t("mkt.trust.title")} lead={t("mkt.trust.lead")} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((Icon, i) => (
            <li key={i} className="rounded-fk bg-surface p-5 shadow-soft">
              <Icon className="size-6 text-primary" aria-hidden />
              <h3 className="mt-3 font-extrabold text-ink">{t(`mkt.trust.t${i + 1}`)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{t(`mkt.trust.d${i + 1}`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Closing() {
  const t = useT();
  return (
    <section className="mx-auto grid max-w-6xl gap-6 px-4 pt-4 lg:grid-cols-2">
      <div className="flex flex-col rounded-fk-lg border border-line bg-sun-soft p-6 sm:p-10">
        <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">{t("mkt.teaser.title")}</h2>
        <p className="mt-3 flex-1 text-muted">{t("mkt.teaser.lead")}</p>
        <LinkButton href="/pricing" variant="outline" className="mt-6 self-start">
          {t("mkt.teaser.cta")}
        </LinkButton>
      </div>
      <div className="relative overflow-hidden rounded-fk-lg border border-line bg-tint-2 p-6 sm:p-10">
        <div className="relative z-10 max-w-sm">
          <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">{t("mkt.cta.title")}</h2>
          <p className="mt-3 text-muted">{t("mkt.cta.lead")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton href="/signup">{t("nav.signup")}</LinkButton>
            <LinkButton href="/demo" variant="outline">{t("mkt.hero.demo")}</LinkButton>
          </div>
        </div>
        <div aria-hidden className="pointer-events-none absolute -bottom-6 -right-6 opacity-60 sm:opacity-100">
          <Mascot mood="happy" size={170} />
        </div>
      </div>
    </section>
  );
}
