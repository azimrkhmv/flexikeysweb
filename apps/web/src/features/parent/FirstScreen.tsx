"use client";

import Link from "next/link";
import { Fragment } from "react";
import { useIslands } from "@/components/islandsLook";
import { Vista } from "@/components/Scenery";
import { LinkButton } from "@/components/ui";
import { useT } from "@/lib/i18n";

/** Where "Start, 2 minutes" goes: the questionnaire in quick mode (B103). */
export const QUICK_START = "/parent/children/new?quick=1";

/**
 * The first screen of a parent with no child (B100, spec 2.3): what happens in three numbered steps and one button
 * (B233; the games demo stays on the landing page). The heading promises no number of questions (it can change after the physio's review).
 * On the islands the picture is Cloudy beside it (HelloCloudy); the older colour sets keep their hills.
 */
export function FirstScreen() {
  const t = useT();
  const islands = useIslands();
  return (
    <section className={`fk-first grid items-center gap-8 ${islands ? "" : "lg:grid-cols-[1.1fr_0.9fr]"}`} data-tour="start">
      <div>
        {/* A line ends between the sentences, not inside one, where they have the room. */}
        <h2>
          {t("first.title").replace(/\. /g, ".\n").split("\n").map((s) => (
            <Fragment key={s}>
              <span className="inline-block">{s}</span>{" "}
            </Fragment>
          ))}
        </h2>
        <p className="mt-3 max-w-[58ch] text-muted">{t("first.text")}</p>
        <ol className="fk-steps mt-6 grid list-none gap-3 p-0">
          {(["answer", "plan", "play"] as const).map((k) => (
            <li key={k} className="flex items-center gap-3 font-bold text-ink">
              {t(`first.step.${k}`)}
            </li>
          ))}
        </ol>
        {/* B264: the skip of B260 is seen before the first question too, quieter than the button. */}
        <div className="fk-first-go mt-7 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-5">
          <LinkButton href={QUICK_START} size="lg" className="w-full sm:w-auto">
            {t("first.start")}
          </LinkButton>
          <Link href={`${QUICK_START}&skip=1`} className="inline-flex min-h-11 items-center self-center px-1 font-bold text-primary underline underline-offset-4">
            {t("quick.skip")}
          </Link>
        </div>
      </div>
      {!islands && <Vista />}
    </section>
  );
}
