"use client";

import { Download } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMounted } from "@/lib/store";

/** The Android app's file (apps/app/README.md says how it is made). There is no iPhone app. */
export const APK_URL = "/download/FlexiKeys.apk";

/** B234: "Download the app". Not inside the app itself (`fk-web-only`), and not on an iPhone, which cannot open it. */
export function DownloadApp({ className = "" }: { className?: string }) {
  const t = useT();
  const mounted = useMounted();
  if (mounted && /iPhone|iPad|iPod/.test(navigator.userAgent)) return null;
  return (
    <div className={`fk-web-only ${className}`} data-download-app>
      <a href={APK_URL} download="FlexiKeys.apk" className="fk-pill" data-kind="second">
        <Download className="size-5" aria-hidden /> {t("app.download")}
      </a>
      <p className="mt-2 max-w-[46ch] text-sm text-muted">{t("app.download.d")}</p>
    </div>
  );
}
