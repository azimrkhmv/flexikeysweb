import type { Metadata } from "next";
import { Commissioner, Onest, Podkova, Unbounded } from "next/font/google";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { TOKENS_CSS } from "./tokens";
import "./directions.css";
import "./a.css";
import "./b.css";
import "./c.css";

export const metadata: Metadata = { title: "Three directions (B173)", robots: { index: false } };

// The fonts of the drafts, on this route only. `preload: false`: a direction downloads only the files it shows.
const podkova = Podkova({ variable: "--font-dx-podkova", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const commissioner = Commissioner({ variable: "--font-dx-commissioner", axes: ["FLAR", "VOLM"], subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const unbounded = Unbounded({ variable: "--font-dx-unbounded", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const onest = Onest({ variable: "--font-dx-onest", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });

// B173 D1, for Bekzod's choice at STOP 1: in development only, like /dev/design.
export default function DirectionsLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production" && process.env.FK_DEV_PAGES !== "1") notFound();
  return (
    <div className={`${podkova.variable} ${commissioner.variable} ${unbounded.variable} ${onest.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: TOKENS_CSS }} />
      {children}
    </div>
  );
}
