import { describe, expect, it } from "vitest";
import { SKILL_GAME_BY_ID } from "@/content/skillGames";
import { makeRounds } from "@/lib/games";
import { pipes, type PipesSettings } from "@/lib/games/reasoning";
import { bestGrid, gapIn, LEAST } from "./room";
import { rowsIn } from "./skillAttention";
import { basketNames } from "./skillKit";
import { boardFor } from "./skillReason";

// B241: how the cards of a game stand in the room its screen leaves (features/activities/room.tsx).
const LAPTOP = [714, 477] as const;
const PHONE = [332, 480] as const;
const SMALL_PHONE = [310, 300] as const;
const SIDEWAYS = [574, 310] as const;
const cols = (n: number, [w, h]: readonly [number, number], max = 400) => bestGrid(n, w, h, max).cols;

// B251: the boards that are too high for a low window stand there in another shape. The rooms are those of child mode.
describe("a high board in a low, wide room", () => {
  const WINDOW = { w: 769, h: 386 }; // 1263 × 580
  const TABLET = { w: 650, h: 404 }; // 960 × 600
  const LARGE = { w: 728, h: 534 }; // 1536 × 730

  it("odd one out: six rows of six stand in two columns, with bigger pictures", () => {
    const low = rowsIn(6, 6, WINDOW);
    expect(low.cols).toBe(2);
    expect(3 * low.high + 2 * 8).toBeLessThanOrEqual(WINDOW.h);
    expect(2 * low.wide + 12).toBeLessThanOrEqual(WINDOW.w);
    expect(low.pic).toBeGreaterThan(48); // what six rows under each other would leave
    expect(rowsIn(6, 6, LARGE).cols).toBe(1);
  });

  it("odd one out: on a phone the rows stay under each other, also held sideways", () => {
    for (const room of [{ w: 332, h: 480 }, { w: 469, h: 295 }]) expect(rowsIn(6, 6, room).cols).toBe(1);
  });

  const game = SKILL_GAME_BY_ID["pipes-skill"];
  const round = (step: number, day = "1") => makeRounds("pipes", game.steps[step - 1].settings as unknown as PipesSettings, `test-${day}`, "en")[0];

  it("pipes: every board fits, with about as many pieces, and its water still has a way", () => {
    for (let step = 1; step <= 12; step++)
      for (const room of [WINDOW, TABLET, LARGE])
        for (const day of ["1", "2", "3"]) {
          const given = round(step, day);
          const r = boardFor(given, room);
          const what = `step ${step} in ${room.w}×${room.h}: ${given.cols}×${given.rows} became ${r.cols}×${r.rows}`;
          // The tap, a flower beside it and one under it stand round the pieces.
          expect(r.rows * 62 + (r.flowers.length > 1 ? 40 : 14), what).toBeLessThanOrEqual(room.h);
          expect(r.cols * 62 + 78, what).toBeLessThanOrEqual(room.w);
          expect(Math.abs((r.cols * r.rows) / (given.cols * given.rows) - 1), what).toBeLessThan(0.15);
          expect(r.flowers.length, what).toBe(given.flowers.length);
          expect(pipes.answers(r), what).toEqual([1]);
          expect(boardFor(given, room), "the same round gives the same board").toEqual(r);
        }
  });

  it("pipes: a board that fits stays as it is, and so does one on a phone", () => {
    for (let step = 1; step <= 8; step++) {
      const small = round(step);
      expect(boardFor(small, WINDOW), `step ${step}`).toBe(small);
    }
    const big = round(12);
    for (const room of [{ w: 332, h: 480 }, { w: 310, h: 300 }, { w: 469, h: 295 }, { w: 976, h: 650 }]) expect(boardFor(big, room)).toBe(big);
  });
});

describe("the names of baskets", () => {
  const letters = (row: string) => row.length * 0.61; // the widest row measured: "прямоугольник"
  const SHAPES = ["звезда", "сердце", "прямоугольник"];
  const TWO = ["прямоугольник фиолетового цвета", "круг розового цвета"];

  it("a long word on the sign gets smaller letters, it stood out by 12 px (B251)", () => {
    const { foot, text } = basketNames(SHAPES, () => 240);
    expect(foot).toBe(0);
    expect(text).toBeGreaterThanOrEqual(14);
    expect(letters("прямоугольник") * text).toBeLessThanOrEqual(240 * 0.82 - 24 - 6 - 36); // the sign without its edges and picture
    expect(basketNames(["Фрукты", "Овощи"], () => 240)).toEqual({ foot: 0, text: 240 * 0.085 }); // short ones stay as big as they were
  });

  it("a name too long for the sign stands under the basket in two rows, a short one in one", () => {
    expect(basketNames(["Фрукты", "Овощи"], () => 120)).toEqual({ foot: 24, text: 14 });
    for (const size of [140, 177, 200]) {
      const { foot, text } = basketNames(TWO, () => size);
      expect(foot, `${size}`).toBe(34);
      expect(text, `${size}`).toBeGreaterThanOrEqual(13.5);
      expect(2 * 1.1 * text, `${size}`).toBeLessThanOrEqual(foot);
      expect(letters("фиолетового цвета") * text, `${size}`).toBeLessThanOrEqual(size + 6);
    }
  });
});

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
