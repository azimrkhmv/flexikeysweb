"use client";

import "@/messages/adult";
import type { ReactNode } from "react";
import { LangSwitch, Logo } from "@/components/brand";
import { Mascot } from "@/components/Mascot";
import { Snow } from "@/components/Snow";
import { Toasts } from "@/components/Toasts";
import { useFixedLook } from "@/lib/appearance";
import { useT } from "@/lib/i18n";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const t = useT();
  useFixedLook(); // B137: sign-up and log-in are always the default look, light
  return (
    <div className="fk-dusk min-h-dvh">
      <Snow />
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Logo />
        <LangSwitch compact />
      </header>
      <main id="main" className="mx-auto w-full max-w-md px-4 pb-16 pt-2">
        <div className="relative z-10 -mb-5 flex items-end justify-center gap-1">
          <div aria-hidden>
            <Mascot mood="wave" size={132} />
          </div>
          <p className="mb-10 rounded-2xl rounded-bl-sm bg-surface px-3 py-2 text-sm font-bold text-ink shadow-soft">{t("auth.bubble")}</p>
        </div>
        <div className="rounded-fk-lg border border-line bg-surface p-6 shadow-lift sm:p-8">
          {children}
        </div>
      </main>
      <Toasts /> {/* B168: "Telegram linked" shows here too; the app's own Toaster replays it after the move */}
    </div>
  );
}
