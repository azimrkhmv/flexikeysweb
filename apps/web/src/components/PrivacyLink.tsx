"use client";

import { useT } from "@/lib/i18n";

/**
 * "Privacy policy", opening /privacy in a new tab (B112): on sign-up and on every consent screen. A plain link, not
 * next/link: the page is under the marketing pages' own root layout, and next/link's prefetch of it from an app page
 * answered 404 (B134). A new tab loads the whole page anyway.
 */
export function PrivacyLink({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <a href="/privacy" target="_blank" className={`text-sm font-bold text-primary underline-offset-2 hover:underline ${className}`}>
      {t("privacy.link")}
    </a>
  );
}
