"use client";

import { House } from "lucide-react";
import Link from "next/link";
import { useT } from "@/lib/i18n";

/** B237: the way to the home page on every screen without a menu (the day, the touch check). */
export function HomeLink({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <Link href="/parent" className={`flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 font-extrabold text-ink shadow-soft ${className}`}>
      <House className="size-5" aria-hidden /> {t("common.home")}
    </Link>
  );
}
