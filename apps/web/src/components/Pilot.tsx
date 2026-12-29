"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { MessageSquarePlus, X } from "lucide-react";
import { Button, Card, Textarea, useAction } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";

// The pilot with real parents: a "test version" banner (NEXT_PUBLIC_TEST_VERSION=1) and a "Send feedback" box on every
// signed-in page; admins read the messages in /admin/feedback.

export const TEST_VERSION = process.env.NEXT_PUBLIC_TEST_VERSION === "1";

export function TestBanner() {
  const t = useT();
  if (!TEST_VERSION) return null;
  return (
    <div role="note" className="mb-6 rounded-2xl border border-sun bg-sun-soft p-4 text-sm font-semibold text-ink">
      {t("pilot.banner")}
    </div>
  );
}

/** `side`: on a wide screen the button stands in the side panel, where it covers nothing (B250); else at the edge of the page. */
export function FeedbackBox({ side = false }: { side?: boolean }) {
  const t = useT();
  const page = usePathname();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const send = useAction(api.sendFeedback);

  const button = (
    <button
      type="button"
      aria-expanded={side ? open : undefined}
      onClick={() => {
        setOpen(!open);
        setSent(false);
      }}
      className={side ? "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 font-bold text-muted transition hover:bg-surface-2" : "fk-feedback fixed bottom-24 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-btn px-4 py-3 text-sm font-bold text-btn-text shadow-soft lg:hidden"}
    >
      <MessageSquarePlus className="size-5" aria-hidden /> <span>{t("feedback.button")}</span>
    </button>
  );
  if (!open) return button;
  const card = (
    <Card className={`w-[min(22rem,calc(100vw-2rem))] space-y-3 p-4 shadow-soft ${side ? "absolute bottom-0 left-full ml-3" : "fixed bottom-24 right-4 z-40 lg:hidden"}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-extrabold text-ink">{t("feedback.title")}</p>
        <button type="button" onClick={() => setOpen(false)} aria-label={t("feedback.close")} className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {sent ? (
        <p role="status" className="text-sm font-semibold text-primary">{t("feedback.sent")}</p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (text.trim() && (await send.run(text, page)) !== undefined) {
              setText("");
              setSent(true);
            }
          }}
        >
          <Textarea aria-label={t("feedback.title")} rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("feedback.hint")} />
          {send.error && <p role="alert" className="text-sm font-semibold text-primary">{send.error}</p>}
          <Button type="submit" size="sm" pending={send.pending} disabled={!text.trim()}>
            {t("feedback.send")}
          </Button>
        </form>
      )}
    </Card>
  );
  return side ? <>{button}{card}</> : card;
}
