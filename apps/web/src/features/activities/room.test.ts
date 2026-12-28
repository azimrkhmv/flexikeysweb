import { describe, expect, it } from "vitest";
import { bestGrid, gapIn, LEAST } from "./room";

// B241: how the cards of a game stand in the room its screen leaves (features/activities/room.tsx).
const LAPTOP = [714, 477] as const;
const PHONE = [332, 480] as const;
const SMALL_PHONE = [310, 300] as const;
const SIDEWAYS = [574, 310] as const;
const cols = (n: number, [w, h]: readonly [number, number], max = 400) => bestGrid(n, w, h, max).cols;

describe("the cards of a game fill its room", () => {
  it("rows are full where they can be: ten cards are five and five", () => {
    expect(cols(10, LAPTOP)).toBe(5);
    expect(cols(8, LAPTOP)).toBe(4);
    expect(cols(6, LAPTOP)).toBe(3);
    expect(cols(9, LAPTOP)).toBe(3);
  });

  it("a high room has short rows, a wide one long rows", () => {
    expect(cols(6, PHONE)).toBe(2);
    expect(cols(4, PHONE)).toBe(2);
    expect(cols(4, [574, 150])).toBe(4);
  });

  it("they lie inside the room, and none is too small to press", () => {
    for (const [w, h] of [LAPTOP, PHONE, SMALL_PHONE, SIDEWAYS])
      for (let n = 1; n <= 24; n++)
        for (const gap of [8, 12, 24]) {
          const g = bestGrid(n, w, h, 200, { gap });
          const rows = Math.ceil(n / g.cols);
          const what = `${n} cards in ${w}×${h}, ${gap} px apart`;
          expect(g.size, what).toBeGreaterThanOrEqual(LEAST);
          expect(g.size, what).toBeLessThanOrEqual(200);
          expect(g.cols * g.size + (g.cols - 1) * gap, what).toBeLessThanOrEqual(w);
          // More cards than the height has room for keep 60 px, and the page scrolls.
          if (g.size > LEAST) expect(rows * g.size + (rows - 1) * gap, what).toBeLessThanOrEqual(h);
        }
  });

  it("words under the cards and flat cards count in the height", () => {
    const { cols: c, size } = bestGrid(4, 700, 300, 400, { foot: 30, ratio: 0.5 });
    const rows = Math.ceil(4 / c);
    expect(rows * (size * 0.5 + 30) + (rows - 1) * 12).toBeLessThanOrEqual(300);
  });

  it("the child's own spacing stays, also in a small room", () => {
    // `gap`: that spacing and 12 px more
    expect(gapIn({ w: 1000, h: 700 }, 20)).toBe(20);
    expect(gapIn({ w: 310, h: 300 }, 20)).toBeLessThan(20);
    for (const spacing of [4, 8, 14, 20]) expect(gapIn({ w: 200, h: 100 }, spacing + 12)).toBeGreaterThanOrEqual(spacing);
  });
});
