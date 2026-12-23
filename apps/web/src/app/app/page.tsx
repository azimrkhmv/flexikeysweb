"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { homeFor } from "@/components/brand";
import { PageSpinner } from "@/components/Waiting";
import { sel, useDb } from "@/lib/api";
import { useMounted } from "@/lib/store";

/** Where the Android app starts (B213, apps/app/capacitor.config.js): the home of who is signed in, the child's games
 * while a child session is open, or the sign-in page. The page it goes to checks the rest (components/AppShell). */
export default function AppStartPage() {
  const mounted = useMounted();
  const db = useDb();
  const router = useRouter();
  const me = sel.me(db);
  const to = !mounted || sel.loading(db) ? null : sel.childAuth(db) ? "/play" : me ? homeFor(me.role) : "/login";
  useEffect(() => {
    if (to) router.replace(to);
  }, [to, router]);
  return <PageSpinner />;
}
