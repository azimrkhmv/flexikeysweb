import type { Metadata, Viewport } from "next";
import { AppUpdate } from "@/components/AppUpdate";
import { LiveProvider } from "@/lib/live/client";
import { RefCatcher } from "@/lib/ref";
import { APPEARANCE_SCRIPT } from "@/lib/appearanceScript";
import { SITE_URL } from "@/lib/site";
import { THEME_COLOR, THEME_CSS } from "@/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "FlexiKeys — adaptive learning games for every child", template: "%s · FlexiKeys" },
  description:
    "FlexiKeys teaches children 3–10 letters, words, numbers and communication through calm games that quietly adapt to each child's hands, pace and needs.",
};

export const viewport: Viewport = { themeColor: THEME_COLOR, width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uz" data-scheme="sky_soft" data-mode="light" data-style="soft" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* The colours of every scheme and mode (B107, lib/theme.ts). With `href` and `precedence` React finds this style by
            name, not by its place: ad blockers (AdGuard) write text into <head>, and then the whole page was drawn again (B179). */}
        <style href="fk-theme" precedence="fk-theme" dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
      </head>
      <body className="min-h-full">
        {/* The look saved on this device (scheme, light/dark, style), set before the first paint (B107). */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
        {/* Live mode: one data cache for every page (a no-op in demo mode). */}
        <LiveProvider>{children}</LiveProvider>
        {/* Only inside the Android app: "a newer version is ready" (B213). */}
        <AppUpdate />
        {/* A centre link's ?ref= code, kept for sign-up (B113). */}
        <RefCatcher />
      </body>
    </html>
  );
}
