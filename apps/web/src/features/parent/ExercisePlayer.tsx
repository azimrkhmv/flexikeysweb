"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { useAction } from "@/components/ui";
import { api } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import type { ExerciseVideo } from "@/lib/types";
import { FormError } from "@/features/auth/parts";

/**
 * An approved exercise video: its picture with a play button, full screen on play (B146). The link to the file is asked
 * for only then. The video element itself goes full screen, never a box around it: only then does the player's own
 * button make it small again (24 Dec 2026). Phones without full screen for page parts (iPhone) open the video in their
 * own player instead (no playsInline). A video without a picture, or one that does not load, shows the plain button.
 */
export function ExercisePlayer({ video, className = "" }: { video: ExerciseVideo; className?: string }) {
  const t = useT();
  const [lang] = useLang();
  const el = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [noPicture, setNoPicture] = useState(false);
  const watch = useAction(api.watchVideo);
  const title = video.title[lang];
  const poster = noPicture ? undefined : video.versions[lang]?.poster;
  const open = watch.pending || !!url;

  const play = async () => {
    // At once, while the tap still allows it: the link comes after a server call.
    const v = el.current;
    if (v && typeof v.requestFullscreen === "function") void v.requestFullscreen().catch(() => undefined);
    const link = await watch.run(video.id, lang);
    if (link) setUrl(link);
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  };

  return (
    <>
      <div className={`relative grid aspect-video place-items-center overflow-hidden ${className}`} style={{ background: "linear-gradient(160deg, var(--hill1), var(--hill2))" }}>
        <video ref={el} controls={open} autoPlay preload="metadata" src={url ?? undefined} poster={open ? poster : undefined} className={`absolute inset-0 size-full bg-ink object-contain ${open ? "" : "invisible"}`} aria-label={title} />
        {!open && (
          <>
            {poster && (
              // A short-lived link to our own storage: next/image could not keep it.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={poster} alt="" loading="lazy" onError={() => setNoPicture(true)} className="absolute inset-0 size-full object-cover" />
            )}
            <button type="button" onClick={play} aria-label={t("exercises.play", { name: title })} className="group absolute inset-0 grid place-items-center focus-visible:outline-offset-[-6px]">
              <span className="fk-btn-2 grid size-16 place-items-center rounded-full shadow-lift transition group-hover:scale-105">
                <Play className="size-7 translate-x-0.5" aria-hidden />
              </span>
            </button>
          </>
        )}
      </div>
      {watch.error && (
        <div className="px-4 pt-3">
          <FormError>{watch.error}</FormError>
        </div>
      )}
    </>
  );
}
