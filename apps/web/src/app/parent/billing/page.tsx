"use client";

import { notify } from "@/components/Toasts";
import { Check, Minus, Sparkles } from "lucide-react";
import { Button, buttonClass, Card, Chip, PageHeader, useAction } from "@/components/ui";
import { PLAN_ROWS } from "@/content/plans";
import { fmtUzs, OFFER } from "@/content/offer";
import { fmtDate } from "@/lib/format";
import { api, sel, useDb } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import { SUPPORT_URL } from "@/lib/site";
import { OfferCard } from "@/features/parent/Offer";
import { Needs } from "@/components/Waiting";

// B21 (spec §14): Free and Pro belong to the family. Pro is free for the first 14 days (B216); the owner pays (simulated until
// after the pilot); a helper sees the plan but never the buttons. One price in so'm (OFFER, TASKS.md Q18). Inside
// the Android app no price and no pay button (`fk-web-only`, B214).

const Cell = ({ v }: { v: string }) => {
  const t = useT();
  if (v === "yes") return <Check className="mx-auto size-5 text-primary" aria-label={t("plans.yes")} />;
  if (v === "no") return <Minus className="mx-auto size-5 text-muted" aria-label={t("plans.no")} />;
  return <span className="text-[13px] sm:text-sm">{t(v)}</span>;
};

export default function Page() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("plans.title")} subtitle={t("plans.subtitle")} />
      {/* B169: Free or Pro, and who owns the family, are never guessed while they load. */}
      <Needs childId="family" parts={["family-plan", "family-helpers"]}>
        <Billing />
      </Needs>
    </>
  );
}

function Billing() {
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const me = sel.me(db);
  const trial = useAction(api.startTrial);
  const pay = useAction(api.payPro);
  if (!me) return null;
  const familyId = sel.familyOf(db, me.id);
  const owner = !!familyId && sel.ownFamily(db, me.id) === familyId;
  const plan = sel.familyPlan(db, familyId);
  const error = trial.error ?? pay.error;
  const canTry = plan.plan === "free" && !plan.trialUsed; // signed up before B216 and never tried Pro
  const buy = async (months: number) => {
    if ((await pay.run(months)) !== undefined) notify.ok(t("plans.paid"));
  };

  return (
    <>
      <OfferCard />

      <Card className="mb-6 flex flex-wrap items-center gap-4">
        <span className="grid size-12 place-items-center rounded-2xl bg-tint-2 text-primary">
          <Sparkles className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold">
            {plan.trial
              ? t("plans.current.trial", { date: fmtDate(plan.trialEndsAt, lang) })
              : t(plan.plan === "pro" ? "plans.current.pro" : "plans.current.free")}
          </p>
          {plan.plan === "pro" && !plan.trial && plan.paidUntil && <p className="text-sm text-muted">{t("plans.paidUntil", { date: fmtDate(plan.paidUntil, lang) })}</p>}
        </div>
        <Chip tone={plan.plan === "pro" ? "leaf" : "gray"}>{t(plan.plan === "pro" ? "plans.col.pro" : "plans.col.free")}</Chip>
      </Card>

      <Card className="mb-6 overflow-x-auto">
        <table className="w-full text-left sm:min-w-[28rem]">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" />
              <th scope="col" className="px-1 py-3 text-center align-top sm:w-36">
                <span className="block text-lg font-extrabold">{t("plans.col.free")}</span>
                <span className="fk-web-only block text-[13px] font-semibold text-muted sm:text-sm">{t("plans.price.free")}</span>
              </th>
              <th scope="col" className="px-1 py-3 text-center align-top sm:w-36">
                <span className="block text-lg font-extrabold text-primary">{t("plans.col.pro")}</span>
                <span className="fk-web-only block text-[13px] font-semibold text-muted sm:text-sm">{t("plans.price.pro", { amount: fmtUzs(OFFER.priceUzs), months: OFFER.periodMonths })}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {PLAN_ROWS.map(([key, free, pro]) => (
              <tr key={key} className="border-b border-line last:border-0">
                <th scope="row" className="py-3 pr-1 text-[13px] font-semibold text-ink sm:pr-3 sm:text-sm">
                  {t(`plans.row.${key}`)}
                </th>
                <td className="px-1 py-3 text-center text-muted">
                  <Cell v={free} />
                </td>
                <td className="px-1 py-3 text-center text-ink">
                  <Cell v={pro} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className={`space-y-4 ${owner && !canTry ? "fk-web-only" : ""}`}>
        {!owner ? (
          <p className="text-muted">{t("plans.ownerOnly")}</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              {canTry && (
                <Button pending={trial.pending} onClick={() => trial.run()}>
                  <Sparkles className="size-4" aria-hidden /> {t("plans.trial")}
                </Button>
              )}
              {/* The real server refuses the simulated payment, so where we can be written to, that is the way to pay. */}
              {SUPPORT_URL ? (
                <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className={buttonClass(canTry ? "outline" : "primary", "md", "fk-web-only")}>
                  {t("offer.howToPay")}
                </a>
              ) : (
                <Button className="fk-web-only" variant={canTry ? "outline" : "primary"} pending={pay.pending} onClick={() => buy(OFFER.periodMonths)}>
                  {t("plans.pay", { months: OFFER.periodMonths })}
                </Button>
              )}
            </div>
            {!SUPPORT_URL && <p className="fk-web-only text-xs text-muted">{t("plans.payNote")}</p>}
          </>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-primary">
            {error}
          </p>
        )}
      </Card>
    </>
  );
}
