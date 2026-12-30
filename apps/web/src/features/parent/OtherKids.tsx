"use client";

import { ChevronRight } from "lucide-react";
import { BareIsle } from "@/components/Island";
import { Avatar, LinkButton } from "@/components/ui";
import { quickLeft } from "@/features/intake/quickScreens";
import { sel, useDb } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Child } from "@/lib/types";
import { goDay } from "./goDay";
import { NoDay, questionsHref } from "./NoDay";

/**
 * B258 (Bekzod, 30 Dec 2026: "there shouldn't be two identical Cloudys"): the home page shows one child's island. The
 * other children are a line each under it: a child with a plan opens there with one press, a child without one is an
 * invitation to finish the questions. `free`: today's tasks are done, so the invitation has the page's big button now.
 * B260: `child`, the one on the island, is asked too when the parent skipped the questions.
 */
export function OtherKids({ child, kids, free, onPick }: { child: Child; kids: Child[]; free: boolean; onPick: (id: string) => void }) {
  const t = useT();
  const db = useDb();
  // One big button at most, also with two children to ask about.
  const skipped = sel.questionsSkipped(db, child.id);
  const asked = !free ? undefined : skipped ? child.id : kids.find((c) => sel.parts(db, c.id, ["plan"]) === "here" && !sel.roadmap(db, c.id))?.id;
  const lines = kids.map((c) => {
    const state = sel.parts(db, c.id, ["plan"]);
    if (state === "pending") return null;
    if (state !== "here") return <NoDay key={c.id} child={c} />;
    if (!sel.roadmap(db, c.id)) return <Invite key={c.id} child={c} main={c.id === asked} />;
    const day = goDay(db, c.id);
    return (
      <button key={c.id} type="button" className="fk-kid" data-kid={c.id} onClick={() => onPick(c.id)}>
        <Avatar emoji={c.avatar} size={40} tone="lavender" />
        <span className="min-w-0 flex-1">
          <b>{c.name}</b>
          {day && <span className="block">{day.done === day.items.length ? t("day.over") : `${t("path.day", { n: day.on + 1 })} · ${day.done}/${day.items.length}`}</span>}
        </span>
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </button>
    );
  });
  return (
    <>
      {skipped && <Invite child={child} main={child.id === asked} skipped />}
      {lines}
    </>
  );
}

/** The child's animal waits on its own small island. What is left to answer, what comes after it, and a button. */
function Invite({ child, main, skipped = false }: { child: Child; main: boolean; skipped?: boolean }) {
  const t = useT();
  const db = useDb();
  const quick = quickLeft(db, child.id);
  return (
    <section className="fk-kid" data-kid={child.id} data-invite aria-labelledby={`invite-${child.id}`}>
      {!skipped && ( // the child on the big island has one already
        <span className="fk-kid-isle" aria-hidden>
          <BareIsle />
          <i>{child.avatar}</i>
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h2 id={`invite-${child.id}`}>{t(skipped ? "home.skipped" : "home.invite", { name: child.name })}</h2>
        <p>{quick ? t(skipped ? "home.skipped.d" : "home.invite.left", { n: quick.left, name: child.name }) : t("home.invite.new", { name: child.name })}</p>
        {quick && (
          <span className="fk-kid-bar" aria-hidden>
            {Array.from({ length: quick.total }, (_, i) => (
              <i key={i} data-on={i < quick.total - quick.left || undefined} />
            ))}
          </span>
        )}
      </div>
      <LinkButton href={questionsHref(db, child.id)} variant={main ? "primary" : "outline"}>
        {t("child.finish.questions")}
      </LinkButton>
    </section>
  );
}
