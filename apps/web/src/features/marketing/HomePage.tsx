"use client";

// Client-side registration of the marketing strings (a server-side import never reaches the browser).
import "@/messages/public";
import Link from "next/link";
import {
  ArrowRight, CalendarDays, Check, ChevronRight, CirclePlay, CircleX, ClipboardList, Download, EyeOff, Hand, Hospital, House, MapPin, Pointer,
  ShieldCheck, Sparkles, Sprout, Stethoscope, Target, Timer, Video, type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { LandingShine } from "@/components/effects/LandingShine";
import { CloudySoft, Fluff } from "@/components/CloudySoft";
import { Mascot } from "@/components/Mascot";
import { Pic } from "@/components/Pics";
import { Chip, LinkButton, TONES, type Tone } from "@/components/ui";
import { DownloadApp } from "@/features/marketing/DownloadApp";
import { OfferLine } from "@/features/marketing/OfferLine";
import { SectionTitle } from "@/features/marketing/chrome";
import { useCloudyMoves } from "@/features/parent/cloudyStore";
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
  useFixedLook(); // B116, B137: always the default look, light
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

/** B173 (Buddy): the evening sky with Cloudy, three pictures and what he says; the words and the buttons under or beside. */
function Hero() {
  const t = useT();
  const moves = useCloudyMoves();
  return (
    <section className="fk-hero">
      <div className="fk-hero-in">
        <div className="fk-hero-scene">
          <div className="fk-hero-deal" aria-hidden>
            {(["hand", "star", "pad"] as const).map((p) => (
              <span key={p}>
                <Pic id={p} />
              </span>
            ))}
          </div>
          <div className="fk-hero-him" aria-hidden>
            <span className="fk-cloudy-bob" data-still={moves ? undefined : ""}>
              <CloudySoft hands="wave" />
            </span>
          </div>
          <Fluff className="fk-hero-bank" />
          <Fluff kind="low" className="fk-hero-bank2" />
          <p className="fk-hero-says">{t("mkt.hero.bubble")}</p>
        </div>
        <div className="fk-hero-copy">
          <p className="fk-hero-about">{t("mkt.hero.eyebrow")}</p>
          <h1>{t("mkt.hero.title")}</h1>
          <p className="fk-hero-lead">{t("mkt.hero.lead")}</p>
          <div className="fk-hero-do">
            {/* B119: the landing page's one Magic UI effect (Cloudy is the other moving thing). */}
            <span className="relative inline-flex rounded-full">
              <Link href="/signup" className="fk-pill" data-kind="main">
                <span>{t("nav.signup")}</span>
                <i aria-hidden>
                  <ArrowRight className="size-5" strokeWidth={2.6} />
                </i>
              </Link>
              <LandingShine />
            </span>
            <Link href="/demo" className="fk-pill" data-kind="second">
              <CirclePlay className="size-5" aria-hidden /> {t("mkt.hero.demo")}
            </Link>
          </div>
          <DownloadApp className="mt-3" />
          <OfferLine className="fk-hero-note mt-4" />
          <ul className="fk-hero-note">
            {["mkt.hero.note1", "mkt.hero.note2", "mkt.hero.note3"].map((k) => (
              <li key={k}>
                <Check className="size-4" aria-hidden /> {t(k)}
              </li>
            ))}
          </ul>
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
                  ["debounceMs", "adapt.debounceMs.more", "teal"],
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
