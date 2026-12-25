import { describe, expect, test } from "vitest";
import {
  createCells,
  type Ground,
  type Move,
  type Picture,
  paintCells,
  RAMP,
  SAMPLES,
  toneRange,
} from "./ascii-painting";

const COLUMNS = 24;
const ROWS = 12;
const DENSEST = RAMP.length - 1;

type Rgb = readonly [number, number, number];

/** A picture whose colour at each place, from 0 to 1, is what `colorAt` says. */
const picture = (colorAt: (x: number, y: number) => Rgb): Picture => {
  const width = COLUMNS * SAMPLES;
  const height = ROWS * SAMPLES;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      data.set([...colorAt(column / (width - 1), row / (height - 1)), 255], (row * width + column) * 4);
    }
  }
  return { width, height, data };
};

/** Black on the left to white on the right, with waves so that a shift shows. */
const waves = picture((x, y) => {
  const value = 255 * (0.7 * x + 0.3 * (0.5 + 0.5 * Math.sin(x * 40 + y * 25)));
  return [value, value, value];
});

const paint = (
  source: Picture,
  { ground = "dark", moves = [], seconds = 0, progress = 1 }: PaintOptions = {},
): Painted => {
  const cells = createCells(COLUMNS, ROWS);
  paintCells(cells, { picture: source, tones: toneRange(source, ground), ground, moves }, seconds, progress);
  return cells;
};
type PaintOptions = { ground?: Ground; moves?: readonly Move[]; seconds?: number; progress?: number };

type Painted = ReturnType<typeof createCells>;

/** The colour at the middle of a cell. */
const cellOf = ({ colors }: Painted, column: number, row: number) => {
  const middle = Math.floor(SAMPLES / 2);
  const start = ((row * SAMPLES + middle) * COLUMNS * SAMPLES + column * SAMPLES + middle) * 4;
  return Array.from(colors.subarray(start, start + 4));
};

const columnOf = (cells: Painted, column: number) =>
  Array.from({ length: ROWS }, (_, row) => cellOf(cells, column, row));

/** The colours of the rows from `from` up to `to`. */
const rowsOf = ({ colors }: Painted, from: number, to: number) =>
  Array.from(colors.subarray(from * COLUMNS * SAMPLES ** 2 * 4, to * COLUMNS * SAMPLES ** 2 * 4));

describe("paintCells", () => {
  test("on a dark ground the bright parts are dense, on a light one the dark parts", () => {
    const dark = paint(waves, { ground: "dark" });
    const light = paint(waves, { ground: "light" });

    expect(dark.glyphs[0]).toBeLessThan(dark.glyphs[COLUMNS - 1]);
    expect(light.glyphs[0]).toBeGreaterThan(light.glyphs[COLUMNS - 1]);
  });

  test("shows a vivid spot as light as what is around it", () => {
    // A red and a grey of the same lightness, as the sun of "Impression, Sunrise" and its sky
    const sun = picture((x, y) => (Math.hypot(x - 0.5, y - 0.5) < 0.15 ? [230, 90, 60] : [117, 117, 117]));
    const { glyphs } = paint(sun);

    expect(glyphs[(ROWS / 2) * COLUMNS + COLUMNS / 2]).toBe(DENSEST);
    expect(glyphs[0]).toBe(0);
  });

  test("draws the same frame for the same moment", () => {
    const moves: Move[] = [{ kind: "water", top: 0, bottom: 1 }];

    expect(paint(waves, { moves, seconds: 3.2 })).toEqual(paint(waves, { moves, seconds: 3.2 }));
  });

  test.each<Move>([
    { kind: "water", top: 0.5, bottom: 1 },
    { kind: "field", top: 0.5, bottom: 1 },
    { kind: "clouds", top: 0.5, bottom: 1 },
    { kind: "mist", top: 0.5, bottom: 1 },
    { kind: "glitter", x: 0.5, width: 0.3, top: 0.5, bottom: 1 },
  ])("moves only the part made of $kind", (step) => {
    const before = paint(waves, { moves: [step], seconds: 1 });
    const after = paint(waves, { moves: [step], seconds: 2 });

    // The light of a part fades out over the row beside it
    expect(rowsOf(after, 0, ROWS / 2 - 1)).toEqual(rowsOf(before, 0, ROWS / 2 - 1));
    expect(rowsOf(after, ROWS / 2, ROWS)).not.toEqual(rowsOf(before, ROWS / 2, ROWS));
  });

  test("breaks up a light's path and leaves the water beside it to its own moves", () => {
    const moves: Move[] = [{ kind: "glitter", x: 0.5, width: 0.2, top: 0, bottom: 1 }];
    const before = paint(waves, { moves, seconds: 1 });
    const after = paint(waves, { moves, seconds: 2 });

    expect(columnOf(after, COLUMNS / 2)).not.toEqual(columnOf(before, COLUMNS / 2));
    expect(columnOf(after, 2)).toEqual(columnOf(before, 2));
  });

  test("keeps what floats whole on moving water", () => {
    const water: Move = { kind: "water", top: 0, bottom: 1 };
    const boat = { kind: "float", x: 0.5, y: 0.5, width: 0.3, height: 0.5 } as const;
    const middle = (cells: Painted) => cellOf(cells, COLUMNS / 2, ROWS / 2);
    const still = paint(waves);
    const held = paint(waves, { moves: [water, { ...boat, bob: 0 }], seconds: 2 });

    expect(middle(paint(waves, { moves: [water], seconds: 2 }))).not.toEqual(middle(still));
    expect(middle(held)).toEqual(middle(still));
    expect(columnOf(held, 2)).not.toEqual(columnOf(still, 2));
    expect(middle(paint(waves, { moves: [water, { ...boat, bob: 0.03 }], seconds: 2 }))).not.toEqual(middle(still));
  });

  test("shines a star as one, the core before the rim, and leaves the sky around it", () => {
    const flat = picture(() => [120, 120, 120]);
    const moves: Move[] = [{ kind: "star", x: 0.5, y: 0.5, radius: 0.2, glow: 0.3 }];
    const lightAt = (seconds: number, column: number) => {
      const cells = createCells(COLUMNS, ROWS);
      paintCells(cells, { picture: flat, tones: [0, 1], ground: "dark", moves }, seconds);
      return cellOf(cells, column, ROWS / 2)[0];
    };
    const [left, core, right] = [COLUMNS / 2 - 4, COLUMNS / 2, COLUMNS / 2 + 3];
    const moments = Array.from({ length: 80 }, (_, i) => i * 0.1);
    const lights = moments.map((seconds) => lightAt(seconds, core));
    const peak = moments[lights.indexOf(Math.max(...lights))];

    expect(Math.max(...lights)).toBeGreaterThan(Math.min(...lights) + 30);
    // As the core is brightest the rim is still on its way up, on both sides alike
    expect(lightAt(peak + 0.4, right)).toBeGreaterThan(lightAt(peak, right));
    expect(Math.abs(lightAt(peak, right) - lightAt(peak, left))).toBeLessThanOrEqual(2);
    expect(new Set(moments.map((seconds) => lightAt(seconds, 1)))).toEqual(new Set([120]));
  });
});

describe("colours", () => {
  /** The red of the samples along one line of the picture. */
  const lineOf = ({ colors }: Painted, line: number) =>
    Array.from({ length: COLUMNS * SAMPLES }, (_, place) => colors[(line * COLUMNS * SAMPLES + place) * 4]);

  test("keeps an outline finer than a cell", () => {
    const mast = Math.floor((COLUMNS * SAMPLES) / 2);
    const boat = picture((x) => (Math.round(x * (COLUMNS * SAMPLES - 1)) === mast ? [20, 20, 20] : [200, 200, 200]));
    const cells = createCells(COLUMNS, ROWS);
    paintCells(cells, { picture: boat, tones: [0, 1], ground: "light", moves: [] }, 0);
    const line = lineOf(cells, 4);

    expect(line.slice(mast - 1, mast + 2)).toEqual([200, 20, 200]);
  });

  test("lets light pass from cell to cell without steps", () => {
    const flat = picture(() => [120, 120, 120]);
    const cells = createCells(COLUMNS, ROWS);
    const moves: Move[] = [{ kind: "water", top: 0, bottom: 1 }];
    paintCells(cells, { picture: flat, tones: [0, 1], ground: "light", moves }, 2);
    const row = ROWS - 2;
    const lit = Array.from({ length: COLUMNS }, (_, column) => cellOf(cells, column, row)[0]);
    const steps = (values: number[]) => values.slice(1).map((value, i) => Math.abs(value - values[i]));
    const line = lineOf(cells, row * SAMPLES + Math.floor(SAMPLES / 2));

    expect(Math.max(...steps(lit))).toBeGreaterThan(SAMPLES);
    expect(Math.max(...steps(line))).toBeLessThanOrEqual(Math.max(...steps(lit)) / SAMPLES + 1);
  });
});

describe("developing", () => {
  test("starts with the colours alone and adds the glyphs", () => {
    const start = paint(waves, { progress: 0 });
    const end = paint(waves, { progress: 1 });

    expect(start.colors).toEqual(end.colors);
    expect(start.glyphs.every((glyph) => glyph === 0)).toBe(true);
    expect(end.glyphs).toContain(DENSEST);
  });

  test("brings up the strongest first, wherever they are", () => {
    const twoLights = picture((x) => {
      const value = x < 0.2 || x > 0.8 ? 255 : 90 + 60 * x;
      return [value, value, value];
    });
    const { glyphs } = paint(twoLights, { progress: 0.5 });
    const row = Array.from(glyphs.subarray(0, COLUMNS));

    expect(row[1]).toBe(DENSEST);
    expect(row[COLUMNS - 2]).toBe(DENSEST);
    expect(row[COLUMNS / 2]).toBe(0);
  });
});
