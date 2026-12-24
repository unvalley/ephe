/**
 * Where to read the picture for a cell, how much stronger it is than painted, and how much more so if
 * it is one of the strong cells. What travels (a cloud, the strokes of a sky) is read at two offsets that
 * fade into each other, so it keeps going without carrying the picture away.
 */
export type Reading = { ax: number; ay: number; bx: number; by: number; mix: number; gain: number; flare: number };

/** Moves what is read towards (x, y) as painted, by `hold` from 0 to 1. */
export const settle = (out: Reading, x: number, y: number, gain: number, hold: number) => {
  out.ax += (x - out.ax) * hold;
  out.ay += (y - out.ay) * hold;
  out.bx += (x - out.bx) * hold;
  out.by += (y - out.by) * hold;
  out.gain += (gain - out.gain) * hold;
  // Held for good, both offsets are the same place, which is then read once
  if (hold === 1) out.mix = 0;
};

/** The same number between 0 and 1 for the same place, with no pattern a reader could see. */
export const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Smooth noise around 0, from -0.5 to 0.5. */
export const noise = (x: number, y: number) => {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = (x - column) ** 2 * (3 - 2 * (x - column));
  const v = (y - row) ** 2 * (3 - 2 * (y - row));
  const top = hash(column, row) * (1 - u) + hash(column + 1, row) * u;
  const bottom = hash(column, row + 1) * (1 - u) + hash(column + 1, row + 1) * u;
  return top * (1 - v) + bottom * v - 0.5;
};
