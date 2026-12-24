import { describe, expect, test } from "vitest";
import { createRide, traceCurrents } from "./currents";
import type { Reading } from "./reading";

const COLUMNS = 40;
const ROWS = 12;
const CELL_ASPECT = 1.625;
const NONE = 127.5;

type Spot = { across?: number; down?: number; tree?: number };

/** A map whose currents, from -1 to 1, and trees, from 0 to 1, are what `spotAt` says for each cell. */
const mapOf = (spotAt: (column: number, row: number) => Spot) => {
  const data = Array.from({ length: COLUMNS * ROWS }, (_, cell) => {
    const { across = 0, down = 0, tree = 0 } = spotAt(cell % COLUMNS, Math.floor(cell / COLUMNS));
    return [NONE * (1 + across), NONE * (1 + down), 255 * tree, 255];
  }).flat();
  return traceCurrents({ width: COLUMNS, height: ROWS, data }, CELL_ASPECT);
};

const placeOf = (column: number, row: number) => ({ x: (column + 0.5) / COLUMNS, y: (row + 0.5) / ROWS });

/** What the currents do to one cell. */
const rideAt = (currents: ReturnType<typeof traceCurrents>, column: number, row: number, seconds: number) => {
  const { x, y } = placeOf(column, row);
  const out: Reading = { ax: x, ay: y, bx: x, by: y, mix: 0, gain: 1, flare: 0 };
  createRide(currents, seconds)(row * COLUMNS + column, x, y, out);
  return out;
};

const MOMENTS = Array.from({ length: 60 }, (_, i) => i * 0.2);

describe("createRide", () => {
  test("slides the paint along a stroke and never across it", () => {
    const right = mapOf(() => ({ across: 1 }));
    const { x, y } = placeOf(20, 5);
    const rides = MOMENTS.map((seconds) => rideAt(right, 20, 5, seconds));

    expect(rides.some(({ ax }) => Math.abs(ax - x) > 1 / COLUMNS)).toBe(true);
    for (const { ay, by } of rides) {
      expect(ay).toBeCloseTo(y);
      expect(by).toBeCloseTo(y);
    }
  });

  test("carries the paint downstream", () => {
    const right = mapOf(() => ({ across: 1 }));
    // What is read moves upstream as what is seen moves down, but for the moment it starts over
    const steps = MOMENTS.slice(1).map(
      (seconds, i) => rideAt(right, 20, 5, seconds).ax - rideAt(right, 20, 5, MOMENTS[i]).ax,
    );

    expect(steps.filter((step) => step < 0).length).toBeGreaterThan(steps.length * 0.9);
  });

  test("starts over only while that reading is faded out", () => {
    const right = mapOf(() => ({ across: 1 }));
    const step = 0.01;
    for (let seconds = 0; seconds < 12; seconds += step) {
      const before = rideAt(right, 20, 5, seconds);
      const after = rideAt(right, 20, 5, seconds + step);
      if (Math.abs(after.ax - before.ax) > 0.5 / COLUMNS) expect(before.mix).toBeGreaterThan(0.98);
      if (Math.abs(after.bx - before.bx) > 0.5 / COLUMNS) expect(before.mix).toBeLessThan(0.02);
    }
  });

  test("passes light from a cell to the one downstream", () => {
    const right = mapOf(() => ({ across: 1 }));
    const lightOf = (column: number) => MOMENTS.map((seconds) => rideAt(right, column, 5, seconds).gain);
    /** How alike two rows of numbers are when the second is taken `late` moments later. */
    const alike = (a: number[], b: number[], late: number) =>
      a.reduce(
        (sum, value, i) => sum + (i + late < b.length && i + late >= 0 ? (value - 1) * (b[i + late] - 1) : 0),
        0,
      );
    const upstream = lightOf(18);
    const downstream = lightOf(22);

    // Four cells on, it is there a good second later
    expect(alike(upstream, downstream, 6)).toBeGreaterThan(alike(upstream, downstream, -6));
  });

  test("leaves what does not run as painted", () => {
    const half = mapOf((column) => ({ across: column < 20 ? 1 : 0 }));
    const { x, y } = placeOf(30, 5);

    for (const seconds of MOMENTS) {
      expect(rideAt(half, 30, 5, seconds)).toEqual({ ax: x, ay: y, bx: x, by: y, mix: 0, gain: 1, flare: 0 });
    }
  });

  test("leans a tree from its foot, in one piece", () => {
    const tree = mapOf(() => ({ tree: 1 }));
    const lean = (row: number) =>
      Math.max(...MOMENTS.map((s) => Math.abs(rideAt(tree, 20, row, s).ax - placeOf(20, row).x)));

    expect(lean(0)).toBeGreaterThan(lean(ROWS / 2));
    expect(lean(ROWS - 1)).toBeLessThan(lean(0) / 10);
    const { ax, bx, ay, gain } = rideAt(tree, 20, 2, 1);
    expect(bx).toBe(ax);
    expect(ay).toBe(placeOf(20, 2).y);
    expect(gain).toBe(1);
  });
});
