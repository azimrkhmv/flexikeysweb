"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LIVE } from "@/lib/api/mode";
import { useT } from "@/lib/i18n";
import { http } from "@/lib/live/http";
import { appVersion, STORE_URL, updateState } from "@/lib/nativeApp";
import { Cloudy } from "./Cloudy";
import { Button, buttonClass } from "./ui";

/**
 * Inside the Android app only (B213): a calm window when this version is too old to work ("must": over every page, no
 * way round it), or when a newer one is in the store ("can": grown-ups' pages only, "Later" closes it until the app
 * starts again). A child may see the first one, so there is no number and no warning colour in it.
 */
export function AppUpdate() {
  const t = useT();
  const path = usePathname() ?? "";
  const [state, setState] = useState<"must" | "can" | null>(null);
  useEffect(() => {
    const version = appVersion();
    // Again after the script in the page (lib/appearanceScript.ts, B214): React drops it if it has to redraw <html>.
    if (version) document.documentElement.dataset.app = "1";
    if (!LIVE || !version) return;
    http<{ minAppVersion: string; latestAppVersion: string }>("GET", "/app/config")
      .then((c) => setState(updateState(version, c)))
      .catch(() => {}); // no answer: the app works on, the next start asks again
  }, []);

  if (!state || (state === "can" && !/^\/(parent|login)(\/|$)/.test(path))) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="app-update" className="fixed inset-0 z-[70] grid place-items-center-safe overflow-y-auto fk-veil p-4">
      <div className="fk-card flex w-full max-w-sm flex-col items-center gap-4 bg-surface p-6 text-center text-ink">
        <Cloudy size={96} />
        <h2 id="app-update" className="text-xl font-extrabold">{t("app.update.title")}</h2>
        <p className="text-muted">{t(state === "must" ? "app.update.must" : "app.update.can")}</p>
        <a href={STORE_URL} autoFocus className={`${buttonClass("primary", "lg")} w-full`}>
          {t("app.update.button")}
        </a>
        {state === "can" && (
          <Button variant="ghost" onClick={() => setState(null)}>
            {t("app.update.later")}
          </Button>
        )}
      </div>
    </div>
  );
}
