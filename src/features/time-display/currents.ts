/**
 * A sky that runs along its own brush strokes.
 *
 * Which way they run is read from the full painting beforehand and kept as a small map, one pixel to a
 * cell: at the size the painting is drawn here, its strokes can no longer be made out. Following them
 * leaves the painting's shapes alone, as a stroke that slides along itself keeps its outline.
 */
import { noise, type Reading, settle } from "./reading";

/** Places a cell looks at along its stroke, each way: upstream first, itself in the middle. */
const REACH = 10;
const PLACES = 2 * REACH + 1;
/** From one place to the next, in widths of a cell. */
const STRIDE = 1.2;
/** Slower than this a stroke ends: at a star, a tree, the hills, or where two currents meet. */
const STILL = 0.06;
/** Where the sky runs fastest its paint slides this many places and starts over, faded from one turn into the next. */
const SLIDE = 3;
const SLIDE_SECONDS = 6;
/** From crest to crest the light on a stroke is this many places long, and so many crests pass a cell in a second. */
const WAVE = 15;
const WAVES_PER_SECOND = 0.14;
/** How far the top of a tree leans, in widths of the picture. */
const LEAN = 0.007;

export type Currents = {
  /** For every cell, the places along its stroke, as x and y from 0 to 1. */
  paths: Float32Array;
  /** The light at each of those places. */
  grains: Float32Array;
  /** How fast a cell runs, from 0 where nothing does to 1. */
  runs: Float32Array;
  /** How far into its slide a cell starts, so the sky does not blur and clear as one. */
  starts: Float32Array;
  /** How much of a cell is a tree, which stands in the sky and does not run with it. */
  trees: Float32Array;
};

/** `map` holds the way across in red and down in green, 127.5 for none, and the trees in blue. */
export const traceCurrents = (
  { width: columns, height: rows, data }: { width: number; height: number; data: ArrayLike<number> },
  cellAspect: number,
): Currents => {
  const cells = columns * rows;
  const paths = new Float32Array(cells * PLACES * 2);
  const grains = new Float32Array(cells * PLACES);
  const trees = Float32Array.from({ length: cells }, (_, cell) => data[cell * 4 + 2] / 255);
  const runs = Float32Array.from({ length: cells }, (_, cell) =>
    Math.min(1, Math.hypot(data[cell * 4] / 127.5 - 1, data[cell * 4 + 1] / 127.5 - 1)),
  );

  const starts = Float32Array.from(
    { length: cells },
    (_, cell) => 1 + 1.6 * noise(((cell % columns) / columns) * 5, (Math.floor(cell / columns) / rows) * 3),
  );

  /** The current at (x, y), blended from the four cells around it, so a path turns smoothly. */
  const currentAt = (x: number, y: number, channel: 0 | 1) => {
    const across = Math.min(columns - 1, Math.max(0, x * columns - 0.5));
    const down = Math.min(rows - 1, Math.max(0, y * rows - 0.5));
    const column = Math.min(columns - 2, Math.floor(across));
    const row = Math.min(rows - 2, Math.floor(down));
    const u = across - column;
    const v = down - row;
    const at = (row * columns + column) * 4 + channel;
    const below = at + columns * 4;
    const upper = data[at] * (1 - u) + data[at + 4] * u;
    const lower = data[below] * (1 - u) + data[below + 4] * u;
    return (upper * (1 - v) + lower * v) / 127.5 - 1;
  };

  for (let cell = 0; cell < cells; cell++) {
    for (const way of [-1, 1]) {
      let x = ((cell % columns) + 0.5) / columns;
      let y = (Math.floor(cell / columns) + 0.5) / rows;
      for (let step = 0; step <= REACH; step++) {
        const place = cell * PLACES + REACH + way * step;
        paths[place * 2] = x;
        paths[place * 2 + 1] = y;
        const across = currentAt(x, y, 0);
        const down = currentAt(x, y, 1);
        const speed = Math.hypot(across, down);
        // Past its end a stroke has no more light to pass on
        if (speed < STILL) continue;
        // About a row from one grain to the next either way, so the light on a stroke is not that on its neighbour
        grains[place] = noise(x * columns * 0.55, y * rows * 0.9);
        x += (way * STRIDE * across) / speed / columns;
        y += (way * STRIDE * down) / speed / (rows * cellAspect);
      }
    }
  }
  return { paths, grains, runs, starts, trees };
};

/** Returns what the currents do to a cell at `seconds`. */
export const createRide = ({ paths, grains, runs, starts, trees }: Currents, seconds: number) => {
  // The light a cell gets is that of the places along its stroke under a wave, and the waves run downstream.
  // The same waves pass every cell, so they are worked out once a frame
  const waves = Float32Array.from({ length: PLACES }, (_, place) => {
    const from = place - REACH;
    const near = 0.5 + 0.5 * Math.cos((Math.PI * from) / (REACH + 1));
    return near * Math.cos(2 * Math.PI * (from / WAVE + seconds * WAVES_PER_SECOND));
  });
  const sway = Math.sin(seconds * 0.9) + 0.4 * Math.sin(seconds * 2.1 + 1);

  return (cell: number, x: number, y: number, out: Reading) => {
    const run = runs[cell];
    if (run > STILL) {
      const turn = (seconds / SLIDE_SECONDS + starts[cell]) % 1;
      const start = cell * PLACES;
      // Two places along the stroke, half a turn apart, each between two of those traced
      const a = REACH + (0.5 - turn) * SLIDE * run;
      const nearA = Math.floor(a);
      const atA = (start + nearA) * 2;
      out.ax = paths[atA] + (paths[atA + 2] - paths[atA]) * (a - nearA);
      out.ay = paths[atA + 1] + (paths[atA + 3] - paths[atA + 1]) * (a - nearA);
      const b = REACH + (0.5 - ((turn + 0.5) % 1)) * SLIDE * run;
      const nearB = Math.floor(b);
      const atB = (start + nearB) * 2;
      out.bx = paths[atB] + (paths[atB + 2] - paths[atB]) * (b - nearB);
      out.by = paths[atB + 1] + (paths[atB + 3] - paths[atB + 1]) * (b - nearB);
      out.mix = Math.abs(2 * turn - 1);
      let light = 0;
      for (let place = 0; place < PLACES; place++) light += grains[start + place] * waves[place];
      out.gain *= 1 + 0.35 * Math.min(1, 2 * run) * Math.min(1, Math.max(-1, light));
    }
    // A tree leans from its foot, and takes the sky right beside it along
    if (trees[cell] > 0) settle(out, x + LEAN * (1 - y) * sway, y, 1, trees[cell]);
  };
};
