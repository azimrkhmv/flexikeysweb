"use client";

import "@/messages/adult";
import { FeedbackBox, TestBanner } from "./Pilot";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { Bell, ChevronDown, LogOut, type LucideIcon } from "lucide-react";
import { HelpButton } from "@/features/parent/Offer";
import { Toasts } from "@/components/Toasts";
import { api, sel, useDb } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useT, useLang } from "@/lib/i18n";
import { gateRedirect } from "@/lib/gate";
import { useMounted } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import { LangSwitch, Logo } from "./brand";
import { PageSpinner } from "./Waiting";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Other paths that light this entry up (the Plan entry is also every child page). */
  match?: string[];
}

/**
 * Client-side role gate for dashboard areas. UX only — the API enforces real authorization.
 * Renders children with the signed-in user once hydrated.
 * While a child session is active, adult areas send you back to child mode: an accidental Back does not end the game.
 * The way out is Home on every child screen, which ends the child session (B237, in place of FR-PLAY-3's gate).
 */
export function RequireRole({ role, children }: { role: Role | Role[]; children: (me: User) => ReactNode }) {
  const mounted = useMounted();
  const db = useDb();
  const me = sel.me(db);
  const childMode = !!sel.childAuth(db);
  const router = useRouter();
  const path = usePathname();
  const roles = Array.isArray(role) ? role : [role];
  const redirect = gateRedirect(me, roles, path, childMode);
  const ok = !!me && !redirect && me.status !== "disabled";

  useEffect(() => {
    if (!mounted || sel.loading(db)) return; // live mode: wait for the server before deciding
    // With what follows the "?": without "quick=1" the sign-in led to the long questions, which have no skip (B263).
    if (redirect) router.replace(gateRedirect(me, roles, path + window.location.search, childMode) ?? redirect);
  });

  // Live mode: the spinner covers the first load only. A page on screen stays mounted while more data loads behind
  // it (B129: after "Make the plan" the plan's own query starts, and the spinner had unmounted the questionnaire,
  // losing its "plan ready" screen).
  const [shown, setShown] = useState(false);
  const ready = mounted && !sel.loading(db) && ok && !childMode;
  if (ready && !shown) setShown(true);
  if (!mounted || !ok || childMode || (!shown && sel.loading(db))) return <PageSpinner />;
  return <>{children(me)}</>;
}

/**
 * `more` (B100, the parent area): entries kept behind one "More" entry. On a laptop "More" opens them in the side
 * panel; on a phone it is the last entry of the bottom bar and leads to a page that lists them.
 */
export function AppShell({ role, nav, more, foot, backdrop, headerExtra, children }: { role: Role | Role[]; nav: NavItem[]; more?: { item: NavItem; items: NavItem[] }; foot?: ReactNode; backdrop?: ReactNode; headerExtra?: ReactNode; children: (me: User) => ReactNode }) {
  return (
    <RequireRole role={role}>
      {(me) => (
        <Shell me={me} nav={nav} more={more} foot={foot} backdrop={backdrop} headerExtra={headerExtra}>
          {/* Live mode connects the parent area first; other dashboards come in later phases. */}
          {children(me)}
        </Shell>
      )}
    </RequireRole>
  );
}

function Shell({ me, nav, more, foot, backdrop, headerExtra, children }: { me: User; nav: NavItem[]; more?: { item: NavItem; items: NavItem[] }; foot?: ReactNode; backdrop?: ReactNode; headerExtra?: ReactNode; children: ReactNode }) {
  const t = useT();
  const [lang] = useLang();
  // The language picked on this device is the user's preference: keep the account in sync (PATCH /users/me).
  useEffect(() => {
    if (me.uiLang !== lang) api.updateMe({ uiLang: lang }).catch(() => {});
  }, [me.uiLang, lang]);
  const path = usePathname();
  const router = useRouter();
  const active = (href: string, match?: string[]) => (href === `/${me.role}` ? path === href : path.startsWith(href)) || !!match?.some((m) => path.startsWith(m));
  const inMore = !!more && (path.startsWith(more.item.href) || more.items.some((i) => active(i.href, i.match)));
  const [moreOpen, setMoreOpen] = useState(false);
  // A low window: the entries stand closer, for a mouse (B250). A finger keeps its 44 px.
  const linkCls = (on: boolean) => `flex items-center gap-3 rounded-2xl px-3 py-2.5 short:pointer-fine:py-1.5 font-bold transition ${on ? "fk-nav-on bg-primary-soft text-primary" : "text-muted hover:bg-surface-2"}`;

  const logout = async () => {
    await api.logout();
    router.replace("/");
  };
  // B160: no name yet (staff made with the create-admin command): the email's first letter, not "?".
  const shownName = me.name.trim() || me.email || me.phone || (me.telegramUsername ? `@${me.telegramUsername}` : "");
  const initial = shownName.charAt(0).toUpperCase() || "?";
  const accountHref = me.role === "parent" || me.role === "admin" ? `/${me.role}/account` : null;

  return (
    <div className="min-h-dvh bg-bg">
      {/* Behind all content (B102: the drifting clouds and Cloudy). */}
      {backdrop}
      {/* B138: the frosted main panel behind the menu and the page (wide screens, the two soft schemes; globals.css). */}
      <div className="fk-panel" aria-hidden />
      {/* Desktop: the menu is a full-height panel fixed to the left edge — brand on top, the signed-in person at the bottom. */}
      <aside className="fk-side fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-surface p-4 print:!hidden lg:flex">
          <div className="flex items-center gap-2 px-2 pb-6 pt-2 short:pb-4">
            <Logo href={`/${me.role}`} small />
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-muted">{t(`role.${me.role}`)}</span>
          </div>
          {/* A scroll container clips what's outside it: -m/p-1.5 leaves room for the 3px + 3px focus ring. */}
          <nav aria-label={t("nav.menu")} className="-m-1.5 min-h-0 flex-1 overflow-y-auto p-1.5">
            <ul className="space-y-1 short:pointer-fine:space-y-0">
              {nav.map(({ href, label, icon: Icon, match }) => (
                <li key={href}>
                  <Link href={href} aria-current={active(href, match) ? "page" : undefined} className={linkCls(active(href, match))}>
                    <Icon className="size-5" aria-hidden />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            {more && (
              <div className="mt-3 border-t-[1.5px] border-line pt-3">
                <button type="button" aria-expanded={moreOpen || inMore} onClick={() => setMoreOpen((o) => !o)} className={`w-full ${linkCls(false)}`}>
                  <more.item.icon className="size-5" aria-hidden />
                  {more.item.label}
                  <ChevronDown className={`ml-auto size-4 transition ${moreOpen || inMore ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {(moreOpen || inMore) && (
                  <ul className="mt-1 space-y-1 short:pointer-fine:space-y-0">
                    {more.items.map(({ href, label, icon: Icon, match }) => (
                      <li key={href}>
                        <Link href={href} aria-current={active(href, match) ? "page" : undefined} className={`${linkCls(active(href, match))} pl-6 text-[15px]`}>
                          <Icon className="size-[18px]" aria-hidden />
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </nav>
          {me.role !== "admin" && (
            <div className="mt-3">
              <FeedbackBox side />
            </div>
          )}
          <div className={`flex items-center gap-3 rounded-2xl bg-surface-2 p-3 ${me.role === "admin" ? "mt-4" : "mt-2"}`}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-btn text-sm font-extrabold text-btn-text" aria-hidden>
              {initial}
            </span>
            {accountHref ? (
              <Link href={accountHref} className="min-w-0 flex-1 rounded-xl hover:underline" title={t("admin.nav.account")}>
                <span className="block truncate text-sm font-extrabold text-ink">{shownName}</span>
                <span className="block truncate text-xs text-muted">{t(`role.${me.role}`)}</span>
              </Link>
            ) : (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-extrabold text-ink">{shownName}</span>
                <span className="block truncate text-xs text-muted">{t(`role.${me.role}`)}</span>
              </span>
            )}
            <button type="button" onClick={logout} className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface" aria-label={t("nav.logout")} title={t("nav.logout")}>
              <LogOut className="size-5" />
            </button>
          </div>
      </aside>

      {/* Content sits right of the panel; on very wide screens it stays centred in the remaining space. */}
      <div className={`fk-main relative z-[1] flex min-h-dvh flex-col pb-28 lg:pl-64 ${foot ? "lg:pb-0" : "lg:pb-8"}`}>
        <div className="mx-auto w-full min-w-0 max-w-[1200px] flex-1 px-4 pb-8 lg:px-8">
          {/* Top bar: brand + sign-out only on small screens (the panel holds them on desktop). */}
          <header className="sticky top-0 z-30 -mx-4 flex h-16 items-center gap-3 fk-header fk-header-lg-flat fk-bar px-4 lg:static lg:mx-0 lg:mt-6 lg:h-12 lg:px-0">
            <div className="flex items-center gap-2 lg:hidden">
              <Logo href={`/${me.role}`} small compact />
              <span className="hidden rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-muted sm:inline">{t(`role.${me.role}`)}</span>
            </div>
            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              {headerExtra}
              {me.role === "parent" && <HelpButton />}
              <LangSwitch compact />
              <Notifications userId={me.id} />
              <button type="button" onClick={logout} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 lg:hidden" aria-label={t("nav.logout")} title={t("nav.logout")}>
                <LogOut className="size-5" />
              </button>
            </div>
          </header>
          <main className="pt-2 lg:pt-4">
            <TestBanner />
            {me.status === "pending_verification" && (
              <div role="status" className="mb-6 rounded-2xl border border-sun bg-sun-soft p-4 text-sm font-semibold text-ink">
                {t("err.pending_verification")}
              </div>
            )}
            {children}
          </main>
        </div>
        {foot}
      </div>

      {me.role !== "admin" && <FeedbackBox />}
      <Toasts />
      <nav aria-label={t("nav.menu")} className="fk-tabbar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="flex overflow-x-auto">
          {(more ? [...nav, { ...more.item, on: inMore }] : nav).map(({ href, label, icon: Icon, match, ...x }) => (
            <li key={href} className={more ? "min-w-0 flex-1" : "min-w-[76px] flex-1"}>
              <Link
                href={href}
                aria-current={("on" in x ? x.on : active(href, match)) ? "page" : undefined}
                className={`flex flex-col items-center gap-1 px-2 py-2.5 text-[11px] font-bold ${("on" in x ? x.on : active(href, match)) ? "text-primary" : "text-muted"}`}
              >
                <Icon className="size-5" aria-hidden />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function Notifications({ userId }: { userId: string }) {
  // B118: Base UI's popover (focus, Escape, outside click and the labels); the look stays the same.
  const t = useT();
  const [lang] = useLang();
  const db = useDb();
  const list = sel.notifications(db, userId);
  const unread = list.filter((n) => !n.read).length;
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`${t("nav.notifications")} (${unread})`}
        className="relative grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2"
      >
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-btn px-1 text-[10px] font-bold text-btn-text">{unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} collisionPadding={16} className="z-40">
          <Popover.Popup className="fk-pop-in w-[min(340px,calc(100vw-32px))] rounded-fk border border-line bg-surface p-2 text-ink shadow-lift outline-none">
            <div className="flex items-center justify-between px-3 py-2">
              <Popover.Title className="font-extrabold">{t("nav.notifications")}</Popover.Title>
              {unread > 0 && (
                <button type="button" className="text-xs font-bold text-primary" onClick={() => api.markRead()}>
                  {t("common.markAllRead")}
                </button>
              )}
            </div>
            <ul className="-m-1.5 max-h-80 overflow-y-auto p-1.5">
              {list.length === 0 && <li className="px-3 py-4 text-sm text-muted">{t("common.none")}</li>}
              {list.slice(0, 10).map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => api.markRead(n.id)} className="flex w-full gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface-2">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? "bg-line" : "bg-primary"}`} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">{t(n.titleKey, n.vars)}</span>
                      <span className="block text-xs text-muted">{fmtDate(n.at, lang, "dateTime")}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
