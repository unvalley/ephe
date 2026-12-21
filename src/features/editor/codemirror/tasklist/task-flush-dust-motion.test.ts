import { describe, expect, test } from "vitest";
import {
  columnHiddenAt,
  createSweep,
  edgeArrival,
  HOLD_MS,
  type InkPixel,
  lastFrameAt,
  mixToward,
  particleFrame,
  seedParticle,
  SWEEP_MS,
  visibleRuns,
} from "./task-flush-dust-motion";

// A repeatable stand-in for Math.random.
const seeded = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const pixel = (x: number, overrides: Partial<InkPixel> = {}): InkPixel => ({
  x,
  y: 140,
  a: 1,
  rgb: [17, 17, 17],
  ...overrides,
});

// Ink from x = 10 to 210 in a line box that starts at x = 8.
const sweepFor = (seed: number) => createSweep({ left: 10, width: 200 }, 8, seeded(seed));

describe("edgeArrival", () => {
  const sweep = sweepFor(1);

  test("the edge crosses the line within the sweep, give or take its ragged front", () => {
    for (let x = 10; x <= 210; x += 5) {
      const t = edgeArrival(sweep, x);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(SWEEP_MS + 28);
    }
  });

  test("the edge moves from left to right", () => {
    expect(edgeArrival(sweep, 200) - edgeArrival(sweep, 20)).toBeGreaterThan(SWEEP_MS / 2);
  });

  test("the edge starts slowly at the box and then rushes", () => {
    const firstFifth = edgeArrival(sweep, 50) - edgeArrival(sweep, 10);
    const lastFifth = edgeArrival(sweep, 210) - edgeArrival(sweep, 170);
    expect(firstFifth).toBeGreaterThan(lastFifth);
  });
});

describe("visibleRuns", () => {
  test("lists the columns whose text still shows", () => {
    const hiddenAt = [100, 100, 300, 300, 200, 400];
    expect(visibleRuns(hiddenAt, 0)).toEqual([[0, 6]]);
    expect(visibleRuns(hiddenAt, 150)).toEqual([[2, 6]]);
    expect(visibleRuns(hiddenAt, 250)).toEqual([
      [2, 4],
      [5, 6],
    ]);
    expect(visibleRuns(hiddenAt, 400)).toEqual([]);
  });

  test("shows the whole line through the hold, and none of it once the edge has passed", () => {
    const sweep = sweepFor(2);
    const hiddenAt = Array.from({ length: 220 }, (_, column) => columnHiddenAt(sweep, column));
    expect(visibleRuns(hiddenAt, HOLD_MS - 1)).toEqual([[0, 220]]);
    expect(visibleRuns(hiddenAt, HOLD_MS + SWEEP_MS + 28)).toEqual([]);
  });
});

describe("particleFrame", () => {
  const sweep = sweepFor(3);

  test("is not drawn while the line's own text still covers it", () => {
    const p = seedParticle(pixel(120, { a: 0.6 }), sweep, seeded(4));
    expect(particleFrame(p, 0)).toBeNull();
    expect(particleFrame(p, p.shownFrom - 1)).toBeNull();
  });

  test("takes over exactly where its pixel was, and never leaves before its column is cut", () => {
    const random = seeded(5);
    for (let x = 10; x < 210; x += 7) {
      const p = seedParticle(pixel(x, { a: 0.6 }), sweep, random);
      expect(HOLD_MS + p.release).toBeGreaterThanOrEqual(p.shownFrom);
      expect(particleFrame(p, p.shownFrom)).toEqual({ x, y: 140, scale: 1, alpha: 0.6, step: 0 });
    }
  });

  test("drifts up and to the right, greys and fades, then is gone", () => {
    const p = seedParticle(pixel(100), sweep, seeded(6));
    const leave = HOLD_MS + p.release;
    const mid = particleFrame(p, leave + p.life * 0.6);
    expect(mid?.x).toBeGreaterThan(100);
    expect(mid?.y).toBeLessThan(140);
    expect(mid?.alpha).toBeLessThan(1);
    expect(mid?.step).toBe(2);
    expect(particleFrame(p, leave + p.life)).toBeNull();
  });
});

describe("mixToward", () => {
  test("moves a colour part of the way to the page", () => {
    expect(mixToward([17, 17, 17], [255, 255, 255], 0)).toEqual([17, 17, 17]);
    expect(mixToward([17, 17, 17], [255, 255, 255], 0.5)).toEqual([136, 136, 136]);
    expect(mixToward([245, 245, 245], [18, 18, 18], 1)).toEqual([18, 18, 18]);
  });
});

describe("lastFrameAt", () => {
  test("is when the slowest particle has faded", () => {
    const sweep = sweepFor(7);
    const random = seeded(8);
    const particles = [10, 50, 90].map((x) => seedParticle(pixel(x), sweep, random));
    const end = lastFrameAt(particles);
    for (const p of particles) {
      expect(particleFrame(p, end)).toBeNull();
      expect(HOLD_MS + p.release + p.life).toBeLessThanOrEqual(end);
    }
  });
});
