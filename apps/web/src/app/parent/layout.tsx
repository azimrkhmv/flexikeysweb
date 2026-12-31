"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Ellipsis, House } from "lucide-react";
import { AppShell, RequireRole, type NavItem } from "@/components/AppShell";
import { Ground, PageFx } from "@/components/Scenery";
import { SkyScene } from "@/components/SkyScene";
import { Snow } from "@/components/Snow";
import { CloudyRoam, CloudySwitch } from "@/features/parent/CloudyRoam";
import { DayFrame } from "@/features/parent/GuidedDay";
import { useMoreNav } from "@/features/parent/nav";
import { useT } from "@/lib/i18n";

export default function ParentLayout({ children }: { children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  // B233: "Start the day" shows one thing at a time, with no menu around it.
  const inDay = path.startsWith("/parent/day/");
  // Home, with its one button; everything else sits behind "More".
  const nav: NavItem[] = [
    { href: "/parent", label: t("parent.nav.overview"), icon: House },
  ];
  const more = { item: { href: "/parent/more", label: t("nav.more"), icon: Ellipsis }, items: useMoreNav() };
  if (inDay) return <RequireRole role="parent">{() => <DayFrame>{children}</DayFrame>}</RequireRole>;
  return (
    <AppShell role="parent" nav={nav} more={more} foot={<Ground />} backdrop={<><SkyScene /><CloudyRoam /></>} headerExtra={<CloudySwitch />}>
      {() => (
        <>
          <PageFx />
          {children}
          <Snow />
        </>
      )}
    </AppShell>
  );
}
