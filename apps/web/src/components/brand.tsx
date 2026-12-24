"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { LANG_NAMES, LANGS, useRouteLang, useT, useLang, type Lang } from "@/lib/i18n";
import type { Role } from "@/lib/types";
import { WhiteCloud } from "./Cloudy";

/** `compact`: the cloud only on screens under 640 px (the signed-in header: with the Help button there is no room for
 * the word on a phone; at 400 px the sign-out button was pushed off the edge, B129). */
export function Logo({ href = "/", small, compact }: { href?: string; small?: boolean; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded-xl" aria-label="FlexiKeys">
      {/* B139 (Update 5 spec 4.1): the same white cloud as Cloudy, 46 px wide in the sidebar. */}
      <WhiteCloud width={small ? 46 : 52} className="fk-logo-cloud text-[var(--cloudyFace)]" />

      <span className={`fk-logo-word font-[family-name:var(--font-display)] font-semibold tracking-tight text-ink ${small ? "text-lg" : "text-xl"} ${compact ? "max-sm:sr-only" : ""}`}>
        Flexi<span className="text-primary">Keys</span>
      </span>
    </Link>
  );
}

export function LangSwitch({ compact }: { compact?: boolean }) {
  const [lang, setLang] = useLang();
  const routeLang = useRouteLang();
  const path = usePathname();
  const router = useRouter();
  const t = useT();
  // On public pages the language is part of the URL (/uz/pricing → /ru/pricing); elsewhere it's a preference.
  const choose = (l: Lang) => {
    setLang(l);
    if (routeLang) router.push(path.replace(/^\/(uz|ru|en)(?=\/|$)/, `/${l}`) + window.location.hash);
  };
  return (
    <label className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 h-10 text-sm font-bold text-muted">
      <Globe className="size-4" aria-hidden />
      <span className="sr-only">{t("nav.language")}</span>
      <select value={lang} onChange={(e) => choose(e.target.value as Lang)} className="bg-transparent font-bold text-ink outline-none">
        {(routeLang ? LANGS : LANGS).map((l) => (
          <option key={l} value={l}>
            {compact ? l.toUpperCase() : LANG_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

export const homeFor = (role: Role) => `/${role}`;
