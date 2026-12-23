import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The fonts come from this repository (B212): a build must work without the network, and every letter of the three
// languages must have a file. fonts.ts itself cannot run here: next/font works only inside a Next build.

const SRC = join(__dirname, "..");
const HERE = "app/fonts.test.ts";

const codeFiles = (readdirSync(SRC, { recursive: true }) as string[])
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => /\.(ts|tsx|css)$/.test(file) && file !== HERE);

function covers(range: string, letter: string): boolean {
  const code = letter.codePointAt(0)!;
  return range.split(",").some((part) => {
    const [from, to = from] = part.trim().replace("U+", "").split("-");
    return parseInt(from, 16) <= code && code <= parseInt(to, 16);
  });
}

/** The file of each font and its range, as they stand in fonts.ts. */
function ranges(font: "nunito" | "fredoka" | "snpro"): string[] {
  const text = readFileSync(join(__dirname, "fonts.ts"), "utf8");
  return text
    .split("localFont(")
    .filter((call) => call.includes(`./fonts/${font}-`))
    .map((call) => /prop: "unicode-range",\s*value:\s*"([^"]+)"/.exec(call)![1]);
}

describe("the fonts of the site", () => {
  it("come from the repository, never from Google", () => {
    const fromGoogle = codeFiles.filter((file) =>
      /next\/font\/google|fonts\.(googleapis|gstatic)\.com/.test(readFileSync(join(SRC, file), "utf8")),
    );
    expect(fromGoogle).toEqual([]);
  });

  it("have a file for every letter of Uzbek and Russian", () => {
    expect(ranges("nunito")).toHaveLength(4);
    expect(ranges("fredoka")).toHaveLength(2);
    const missing = [..."oʻgʻOʻGʻёЁўқғҳЎҚҒҲ№"].filter((letter) => !ranges("nunito").some((r) => covers(r, letter)));
    expect(missing).toEqual([]);
    // SN Pro, the font of the Buddy look (B173); its okina file has the ʻ that the font itself does not have.
    expect(ranges("snpro")).toHaveLength(5);
    expect([..."oʻgʻOʻGʻёЁўқғҳЎҚҒҲ№"].filter((letter) => !ranges("snpro").some((r) => covers(r, letter)))).toEqual([]);
  });
});
