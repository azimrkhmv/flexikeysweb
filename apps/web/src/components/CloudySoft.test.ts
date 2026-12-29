import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { CLOUDY_FORMS, CloudySoft, type SoftFace } from "./CloudySoft";

// B249 (Bekzod, 29 Dec 2026: Cloudy as a cat had crooked eyes). A curious face was turned while the head stood straight.
// Only the whole head may lean, with its ears and its nose (`.fk-him-head` in globals.css), and the cloud, which has no
// head of its own, never does.
const OPEN: SoftFace[] = ["calm", "wow", "curious", "thinking"];

/** The groups around his eyes, from the outside in. */
function aroundTheEyes(svg: string) {
  const groups: string[] = [];
  for (const [tag] of svg.matchAll(/<\/?g\b[^>]*>/g)) {
    if (tag === "</g>") groups.pop();
    else if (groups.push(tag) && tag.includes("fk-him-eyes")) return groups;
  }
  return [];
}

test.each(CLOUDY_FORMS.flatMap((form) => OPEN.map((face) => ({ form, face }))))("$form, $face: the eyes never turn alone", ({ form, face }) => {
  const groups = aroundTheEyes(renderToStaticMarkup(createElement(CloudySoft, { form, face })));
  expect(groups.length).toBeGreaterThan(1);
  expect(groups.filter((g) => g.includes("rotate"))).toEqual([]);
  expect(groups.some((g) => g.includes("fk-him-head"))).toBe(form !== "cloud");
});
