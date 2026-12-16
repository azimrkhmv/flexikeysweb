import type { Metadata } from "next";
import { Commissioner, Google_Sans, Onest, Podkova, Manrope, SN_Pro, Unbounded, Wix_Madefor_Display } from "next/font/google";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { TOKENS_CSS } from "./tokens";
import "./directions.css";
import "./a.css";
import "./b.css";
import "./c.css";
import "./d.css";
import "./soft.css";
import "./e.css";
import "./f.css";
import "./g.css";
import "./h.css";

export const metadata: Metadata = { title: "Three directions (B173)", robots: { index: false } };

// The fonts of the drafts, on this route only. `preload: false`: a direction downloads only the files it shows.
const podkova = Podkova({ variable: "--font-dx-podkova", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const commissioner = Commissioner({ variable: "--font-dx-commissioner", axes: ["FLAR", "VOLM"], subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const unbounded = Unbounded({ variable: "--font-dx-unbounded", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const onest = Onest({ variable: "--font-dx-onest", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });

// D only: the Uzbek ʻ and ʼ (U+02BB, U+02BC) drawn with the fonts' own ‘ and ’, about 1 KB each. Nunito's ʻ is 0.50 em wide with
// 0.21 em of air on each side (its ‘ is 0.21 em in all) and Fredoka has neither letter, so "oʻyin" showed a wide gap.
const okinaN = localFont({ variable: "--font-dx-okina-n", src: "./okina-nunito.woff2", weight: "200 1000", declarations: [{ prop: "unicode-range", value: "U+02BB-02BC" }], adjustFontFallback: false, preload: false });
const okinaF = localFont({ variable: "--font-dx-okina-f", src: "./okina-fredoka.woff2", weight: "300 700", declarations: [{ prop: "unicode-range", value: "U+02BB-02BC" }], adjustFontFallback: false, preload: false });

// E to H. Where a font has no ʻ (U+02BB), or a wide half-empty one, its own ‘ stands in, as for D.
const snPro = SN_Pro({ variable: "--font-dx-snpro", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const google = Google_Sans({ variable: "--font-dx-google", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const wix = Wix_Madefor_Display({ variable: "--font-dx-wix", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const okinaWix = localFont({ variable: "--font-dx-okina-wix", src: "./okina-wix.woff2", weight: "400 800", declarations: [{ prop: "unicode-range", value: "U+02BB-02BC" }], adjustFontFallback: false, preload: false });
const manrope = Manrope({ variable: "--font-dx-manrope", subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", preload: false });
const okinaManrope = localFont({ variable: "--font-dx-okina-manrope", src: "./okina-manrope.woff2", weight: "200 800", declarations: [{ prop: "unicode-range", value: "U+02BB-02BC" }], adjustFontFallback: false, preload: false });
const okinaSn = localFont({ variable: "--font-dx-okina-sn", src: "./okina-snpro.woff2", weight: "200 900", declarations: [{ prop: "unicode-range", value: "U+02BB-02BC" }], adjustFontFallback: false, preload: false });

// B173 D1, for Bekzod's choice at STOP 1: in development only, like /dev/design.
export default function DirectionsLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production" && process.env.FK_DEV_PAGES !== "1") notFound();
  return (
    <div className={`${podkova.variable} ${commissioner.variable} ${unbounded.variable} ${onest.variable} ${okinaN.variable} ${okinaF.variable} ${snPro.variable} ${okinaSn.variable} ${google.variable} ${manrope.variable} ${okinaManrope.variable} ${wix.variable} ${okinaWix.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: TOKENS_CSS }} />
      {children}
    </div>
  );
}
