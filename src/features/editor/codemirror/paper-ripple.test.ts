import { describe, expect, it } from "vitest";
import { type Bounds, movedDots, RIPPLE, waveAt } from "./paper-ripple";

const WIDE: Bounds = { left: -2000, top: -2000, right: 2000, bottom: 2000 };

describe("waveAt", () => {
  it("is strongest on the ring's front and weaker off it", () => {
    const age = 400;
    const front = RIPPLE.speedPxPerMs * age;
    const peak = waveAt(front, age);
    expect(peak).toBeCloseTo((1 - age / RIPPLE.lifeMs) ** 1.4);
    expect(waveAt(front - RIPPLE.widthPx, age)).toBeLessThan(peak);
    expect(waveAt(front + RIPPLE.widthPx, age)).toBeLessThan(peak);
  });

  it("fades as the ripple ages and is gone by the end of its life", () => {
    const at = (age: number) => waveAt(RIPPLE.speedPxPerMs * age, age);
    expect(at(800)).toBeLessThan(at(200));
    expect(waveAt(RIPPLE.speedPxPerMs * RIPPLE.lifeMs, RIPPLE.lifeMs)).toBe(0);
    expect(waveAt(0, -1)).toBe(0);
  });
});

describe("movedDots", () => {
  const ripple = { x: 0, y: 0, startedAt: 0 };
  // About 5 cells out, the ring is passing right over the dot at (130, 0).
  const now = 130 / RIPPLE.speedPxPerMs;

  it("pushes a dot on the ring away from where the ripple started", () => {
    const dot = movedDots([ripple], now, WIDE).find((d) => d.x === 130 && d.y === 0);
    expect(dot?.dx).toBeGreaterThan(0);
    expect(dot?.dy).toBeCloseTo(0);
  });

  it("leaves dots far from the ring alone", () => {
    const dots = movedDots([ripple], now, WIDE);
    expect(dots.length).toBeGreaterThan(0);
    for (const dot of dots) {
      expect(Math.abs(Math.hypot(dot.x, dot.y) - 130)).toBeLessThan(RIPPLE.widthPx * 3);
    }
  });

  it("only looks inside the bounds", () => {
    const dots = movedDots([ripple], now, { left: 0, top: -10, right: 2000, bottom: 10 });
    expect(dots.every((dot) => dot.x >= 0 && dot.y === 0)).toBe(true);
  });

  it("moves nothing once the ripple has faded", () => {
    expect(movedDots([ripple], RIPPLE.lifeMs, WIDE)).toEqual([]);
  });

  it("keeps a dot two rings cross at full strength, not more", () => {
    const meeting = [ripple, { x: 260, y: 0, startedAt: 0 }];
    const dot = movedDots(meeting, now, WIDE).find((d) => d.x === 130 && d.y === 0);
    expect(dot?.wave).toBeLessThanOrEqual(1);
    // The two pushes cancel out where the rings meet head-on.
    expect(dot?.dx).toBeCloseTo(0);
  });
});
