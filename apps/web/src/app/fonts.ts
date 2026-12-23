import localFont from "next/font/local";

// The fonts of the site, from this folder and not from Google (B212): a build needs no network. One call for each
// file, because `declarations` count for the whole call. Next reads the values from the text, so each call has them
// written out. globals.css puts the files together into --font-nunito and --font-fredoka.
// B173: Buddy, the default look, is set in SN Pro; only its files are fetched ahead. The other schemes keep Nunito and
// Fredoka, which load when they are used.
// All are under the SIL Open Font License 1.1: fonts/OFL-Nunito.txt, fonts/OFL-Fredoka.txt and fonts/OFL-SNPro.txt.

const nunitoLatin = localFont({
  src: "./fonts/nunito-latin.woff2",
  variable: "--nunito-latin",
  weight: "200 1000",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

const nunitoLatinExt = localFont({
  src: "./fonts/nunito-latin-ext.woff2",
  variable: "--nunito-latin-ext",
  weight: "200 1000",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+100-2BA, U+2BD-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+304, U+308, U+329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

// Russian.
const nunitoCyrillic = localFont({
  src: "./fonts/nunito-cyrillic.woff2",
  variable: "--nunito-cyrillic",
  weight: "200 1000",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+301, U+400-45F, U+490-491, U+4B0-4B1, U+2116" }],
});

// The other Uzbek Cyrillic letters: қ, ғ, ҳ.
const nunitoCyrillicExt = localFont({
  src: "./fonts/nunito-cyrillic-ext.woff2",
  variable: "--nunito-cyrillic-ext",
  weight: "200 1000",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "unicode-range", value: "U+460-52F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F" },
  ],
});

const fredokaLatin = localFont({
  src: "./fonts/fredoka-latin.woff2",
  variable: "--fredoka-latin",
  weight: "500 700",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

const fredokaLatinExt = localFont({
  src: "./fonts/fredoka-latin-ext.woff2",
  variable: "--fredoka-latin-ext",
  weight: "500 700",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+100-2BA, U+2BD-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+304, U+308, U+329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

const snproLatin = localFont({
  src: "./fonts/snpro-latin.woff2",
  variable: "--snpro-latin",
  weight: "200 900",
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

// SN Pro has no Uzbek ʻ and ʼ (as in oʻyin): this 1 KB file draws them with its own ‘ and ’.
const snproOkina = localFont({
  src: "./fonts/snpro-okina.woff2",
  variable: "--snpro-okina",
  weight: "200 900",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+2BB-2BC" }],
});

const snproLatinExt = localFont({
  src: "./fonts/snpro-latin-ext.woff2",
  variable: "--snpro-latin-ext",
  weight: "200 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+100-2BA, U+2BD-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+304, U+308, U+329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

const snproCyrillic = localFont({
  src: "./fonts/snpro-cyrillic.woff2",
  variable: "--snpro-cyrillic",
  weight: "200 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+301, U+400-45F, U+490-491, U+4B0-4B1, U+2116" }],
});

const snproCyrillicExt = localFont({
  src: "./fonts/snpro-cyrillic-ext.woff2",
  variable: "--snpro-cyrillic-ext",
  weight: "200 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "unicode-range", value: "U+460-52F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F" },
  ],
});

/** The classes for <html>: each one sets the variable of its file. */
export const fontVariables = [
  nunitoLatin,
  nunitoLatinExt,
  nunitoCyrillic,
  nunitoCyrillicExt,
  fredokaLatin,
  fredokaLatinExt,
  snproLatin,
  snproOkina,
  snproLatinExt,
  snproCyrillic,
  snproCyrillicExt,
]
  .map((font) => font.variable)
  .join(" ");
