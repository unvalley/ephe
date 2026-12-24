/**
 * A painting redrawn as glyphs on a fixed grid, moving the way what it shows moves.
 *
 * The glyphs never travel: each cell changes its glyph and colour in place, and the picture under
 * the grid moves. Kept free of the DOM so it can be tested; `painting-canvas.tsx` puts it on a canvas.
 */

/** Sparsest to densest. */
export const RAMP = " .:+*ox%#@";
/** The picture is read at three samples per cell each way: enough for the outline of a boat, and to move it by less than a cell. */
export const SAMPLES = 3;

/**
 * What the glyphs are drawn on. By daylight it is light, and a denser glyph is a darker part of the
 * painting, as ink on paper; after sunset it is dark, and a denser glyph is a brighter part, as a lamp.
 */
export type Ground = "light" | "dark";

/** RGBA pixels, as `ImageData` holds them. */
export type Picture = { width: number; height: number; data: ArrayLike<number> };

/**
 * How a part of a painting moves, by what it is made of:
 * - `water` rolls towards the viewer in bands that widen as they near
 * - `glitter` is a light's path on the water: each stroke of it slides on its own, breaks and joins again
 * - `clouds` drift slowly sideways
 * - `mist` thickens and thins over what stands in it
 * - `field` bends where a gust passes over it
 * - `stars` stay put and flare one by one
 * - `swirl` turns the sky around a centre
 * - `float` rides the water in one piece, `bob` up and down; with no `bob` it holds still
 *
 * Moves are applied in order. `glitter` and `float` take their place over from the moves before them, so
 * put a boat after the water it is on.
 */
export type Move =
  | { kind: "water" | "clouds" | "mist" | "field" | "stars"; top: number; bottom: number; left?: number }
  | { kind: "glitter"; x: number; width: number; top: number; bottom: number }
  | { kind: "swirl"; x: number; y: number; radius: number }
  | { kind: "float"; x: number; y: number; width: number; height: number; bob: number };

/**
 * One frame, row by row: a glyph for every cell as its place in `RAMP`, and the painting's colours as opaque
 * RGBA, `SAMPLES` to a cell each way. A boat is only a few cells long: with one colour to a cell its outline
 * would be a smear.
 */
export type Cells = { columns: number; rows: number; glyphs: Uint8Array; colors: Uint8ClampedArray };

export const createCells = (columns: number, rows: number): Cells => ({
  columns,
  rows,
  glyphs: new Uint8Array(columns * rows),
  colors: new Uint8ClampedArray(columns * rows * SAMPLES * SAMPLES * 4).fill(255),
});

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * How much a colour stands out from its ground, from 0: by its lightness, and by its vividness too.
 * Monet painted the sun of "Impression, Sunrise" as light as the sky around it, so by lightness alone
 * it would vanish.
 */
const strength = (r: number, g: number, b: number, ground: Ground) => {
  const lightness = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const vividness = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  return (ground === "light" ? 1 - lightness : lightness) + 0.45 * vividness;
};

/** The same number between 0 and 1 for the same cell, with no pattern a reader could see. */
const hash = (x: number, y: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Smooth noise around 0, from -0.5 to 0.5. */
const noise = (x: number, y: number) => {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = (x - column) ** 2 * (3 - 2 * (x - column));
  const v = (y - row) ** 2 * (3 - 2 * (y - row));
  const top = hash(column, row) * (1 - u) + hash(column + 1, row) * u;
  const bottom = hash(column, row + 1) * (1 - u) + hash(column + 1, row + 1) * u;
  return top * (1 - v) + bottom * v - 0.5;
};

/**
 * Where to read the picture for a cell, how much stronger it is than painted, and how much more so if
 * it is one of the strong cells. What travels (a cloud, a turning sky) is read at two offsets that
 * fade into each other, so it keeps going without carrying the picture away.
 */
type Reading = { ax: number; ay: number; bx: number; by: number; mix: number; gain: number; flare: number };

/** Moves what is read towards (x, y) as painted, by `hold` from 0 to 1. */
const settle = (out: Reading, x: number, y: number, gain: number, hold: number) => {
  out.ax += (x - out.ax) * hold;
  out.ay += (y - out.ay) * hold;
  out.bx += (x - out.bx) * hold;
  out.by += (y - out.by) * hold;
  out.gain += (gain - out.gain) * hold;
};

const move = (out: Reading, step: Move, x: number, y: number, seconds: number) => {
  if (step.kind === "float") {
    const dx = (2 * (x - step.x)) / step.width;
    const dy = (2 * (y - step.y)) / step.height;
    const hold = clamp01((1.5 - dx * dx - dy * dy) / 0.5);
    if (hold === 0) return;
    // Each on its own beat, taken from where it is
    const beat = step.x * 40;
    const lift = step.bob * (Math.sin(seconds * 1.4 + beat) + 0.5 * dx * Math.sin(seconds * 1.05 + 2 * beat));
    settle(out, x, y + lift, 1, hold);
    return;
  }
  if (step.kind === "swirl") {
    const dx = x - step.x;
    const dy = y - step.y;
    const near = Math.exp(-(dx * dx + dy * dy) / (step.radius * step.radius));
    if (near < 0.02) return;
    const cycle = seconds / 9;
    const turn = (phase: number) => (phase - 0.5) * 1.5 * near;
    const a = turn(cycle % 1);
    const b = turn((cycle + 0.5) % 1);
    out.ax += dx * Math.cos(a) - dy * Math.sin(a) - dx;
    out.ay += dx * Math.sin(a) + dy * Math.cos(a) - dy;
    out.bx += dx * Math.cos(b) - dy * Math.sin(b) - dx;
    out.by += dx * Math.sin(b) + dy * Math.cos(b) - dy;
    out.mix = Math.abs(2 * (cycle % 1) - 1);
    return;
  }
  if (y < step.top || y > step.bottom) return;
  const depth = (y - step.top) / (step.bottom - step.top);
  if (step.kind === "glitter") {
    const across = (2 * (x - step.x)) / step.width;
    const hold = clamp01((1.3 - across * across) / 0.5);
    if (hold === 0) return;
    const stroke = y * 24;
    const slide = 0.7 * Math.sin(stroke * 2.4 + seconds * 1.6) + 0.5 * Math.sin(stroke * 5.3 - seconds * 2.3);
    settle(out, x + (0.004 + 0.014 * depth) * slide, y, 1, hold);
    // On the strokes and not the water between them, which would turn into a dark box around the path
    out.flare = hold * (0.15 + 1.1 * noise(stroke * 0.9 - seconds * 0.5, seconds * 0.9 + x * 6));
    return;
  }
  if (x < (step.left ?? 0)) return;
  switch (step.kind) {
    case "water": {
      // By distance rather than by height on the picture, so the bands lie closer together the further off
      const distance = 1 / (depth + 0.18);
      const wave = distance * 9 + seconds * 1.7 + noise(x * 4, y * 5) * 4;
      const shift = (0.002 + 0.011 * depth) * Math.sin(wave);
      out.ax += shift;
      out.bx += shift;
      // Its light comes in gradually, or the far edge of the water would show as a line
      const edge = Math.min(1, 5 * depth);
      const crest = (0.06 + 0.08 * depth) * Math.cos(wave) + 0.2 * noise(x * 9 - seconds * 0.35, y * 24);
      out.gain *= 1 + edge * crest;
      return;
    }
    case "mist": {
      const edge = Math.min(1, 5 * depth, 5 * (1 - depth));
      out.gain *= 1 + 0.4 * edge * noise(x * 3.5 - seconds * 0.16, y * 3 + seconds * 0.07);
      return;
    }
    case "clouds": {
      const cycle = seconds / 20;
      out.ax -= ((cycle % 1) - 0.5) * 0.12;
      out.bx -= (((cycle + 0.5) % 1) - 0.5) * 0.12;
      out.mix = Math.abs(2 * (cycle % 1) - 1);
      return;
    }
    case "field": {
      const gust = noise(x * 3 - seconds * 0.9, y * 4) * 2;
      out.ax += gust * 0.012;
      out.bx += gust * 0.012;
      out.gain *= 1 + gust * 0.35;
      return;
    }
    case "stars": {
      const pace = 1.5 + 2.5 * hash(Math.round(x * 997), Math.round(y * 991));
      const phase = 6.28 * hash(Math.round(y * 613), Math.round(x * 619));
      out.flare = 0.9 * Math.max(0, Math.sin(seconds * pace + phase)) ** 8;
      return;
    }
  }
};

/** The weakest and strongest of the picture, leaving out the extremes, so every painting uses the whole ramp. */
export const toneRange = (picture: Picture, ground: Ground): readonly [number, number] => {
  const tones: number[] = [];
  for (let i = 0; i < picture.width * picture.height * 4; i += 4) {
    tones.push(strength(picture.data[i], picture.data[i + 1], picture.data[i + 2], ground));
  }
  tones.sort((a, b) => a - b);
  return [tones[Math.floor(tones.length * 0.03)], tones[Math.floor(tones.length * 0.985)]];
};

const within = (index: number, length: number) => Math.min(length - 1, Math.max(0, index));

/**
 * Reads the samples of one cell and adds `weight` of them to `into`, from where the cell is centred at
 * (x, y) in the picture, from 0 to 1. A sample is one pixel, so all of a cell's lie equally far between
 * pixels, and how much each neighbour counts is worked out once.
 */
const readCell = ({ width, height, data }: Picture, x: number, y: number, into: Float32Array, weight: number) => {
  const px = x * width - SAMPLES / 2;
  const py = y * height - SAMPLES / 2;
  const left = Math.floor(px);
  const top = Math.floor(py);
  const fx = px - left;
  const fy = py - top;
  const nearUpper = (1 - fx) * (1 - fy) * weight;
  const nextUpper = fx * (1 - fy) * weight;
  const nearLower = (1 - fx) * fy * weight;
  const nextLower = fx * fy * weight;
  let at = 0;
  for (let line = 0; line < SAMPLES; line++) {
    const upper = within(top + line, height) * width;
    const lower = within(top + line + 1, height) * width;
    for (let place = 0; place < SAMPLES; place++) {
      const near = within(left + place, width);
      const next = within(left + place + 1, width);
      const a = (upper + near) * 4;
      const b = (upper + next) * 4;
      const c = (lower + near) * 4;
      const d = (lower + next) * 4;
      for (let channel = 0; channel < 3; channel++) {
        into[at++] +=
          data[a + channel] * nearUpper +
          data[b + channel] * nextUpper +
          data[c + channel] * nearLower +
          data[d + channel] * nextLower;
      }
    }
  }
};

/**
 * Lights the colours, from one light for each cell. It is blended from cell to cell:
 * a light that stopped at the edge of its cell would show as boxes and stripes.
 */
const lightColors = ({ columns, rows, colors }: Cells, lights: Float32Array) => {
  // The lights along one line of samples, with the last one twice, for what lies past its middle
  const along = new Float32Array(columns + 1);
  let at = 0;
  for (let line = 0; line < rows * SAMPLES; line++) {
    const down = Math.min(rows - 1, Math.max(0, (line + 0.5) / SAMPLES - 0.5));
    const row = Math.floor(down);
    const upper = row * columns;
    const lower = within(row + 1, rows) * columns;
    for (let column = 0; column < columns; column++) {
      along[column] = lights[upper + column] + (lights[lower + column] - lights[upper + column]) * (down - row);
    }
    along[columns] = along[columns - 1];
    for (let place = 0; place < columns * SAMPLES; place++) {
      const across = Math.max(0, (place + 0.5) / SAMPLES - 0.5);
      const left = Math.floor(across);
      const light = along[left] + (along[left + 1] - along[left]) * (across - left);
      colors[at] *= light;
      colors[at + 1] *= light;
      colors[at + 2] *= light;
      at += 4;
    }
  }
};

/**
 * How far a glyph has come up, from 0 to 1, when the painting is `progress` of the way to being drawn.
 * All of it comes up where it is, the strongest first: the stars before the sky, the sun before the mist.
 * `grain`, from 0 to 1, keeps cells of one tone from turning up as one.
 */
const developed = (tone: number, grain: number, progress: number): number =>
  clamp01((progress - 0.5 * (1 - tone) - 0.15 * grain) / 0.35);

/** Fills `cells` with the painting as it looks at `seconds`. The colours are all there from the start; `progress` is the glyphs'. */
export const paintCells = (
  cells: Cells,
  picture: Picture,
  [weakest, strongest]: readonly [number, number],
  ground: Ground,
  moves: readonly Move[],
  seconds: number,
  progress = 1,
): void => {
  const { columns, rows, glyphs, colors } = cells;
  // One of each for the whole frame: this runs for every cell, 20 times a second
  const samples = new Float32Array(SAMPLES * SAMPLES * 3);
  const lights = new Float32Array(columns * rows);
  const reading: Reading = { ax: 0, ay: 0, bx: 0, by: 0, mix: 0, gain: 1, flare: 0 };
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) / rows;
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5) / columns;
      const cell = row * columns + column;
      reading.ax = reading.bx = x;
      reading.ay = reading.by = y;
      reading.mix = reading.flare = 0;
      reading.gain = 1;
      for (const step of moves) move(reading, step, x, y, seconds);
      samples.fill(0);
      readCell(picture, reading.ax, reading.ay, samples, 1 - reading.mix);
      if (reading.mix > 0) readCell(picture, reading.bx, reading.by, samples, reading.mix);
      let r = 0;
      let g = 0;
      let b = 0;
      for (let at = 0; at < samples.length; at += 3) {
        const sample = at / 3;
        const line = row * SAMPLES + Math.floor(sample / SAMPLES);
        const start = ((line * columns + column) * SAMPLES + (sample % SAMPLES)) * 4;
        r += colors[start] = samples[at];
        g += colors[start + 1] = samples[at + 1];
        b += colors[start + 2] = samples[at + 2];
      }
      r /= SAMPLES * SAMPLES;
      g /= SAMPLES * SAMPLES;
      b /= SAMPLES * SAMPLES;

      const tone = clamp01((strength(r, g, b, ground) - weakest) / (strongest - weakest));
      const gain = reading.gain * (1 + reading.flare * tone * tone);
      const shown = progress < 1 ? developed(tone, hash(column, row), progress) : 1;
      glyphs[cell] = Math.min(RAMP.length - 1, Math.floor(clamp01(tone * gain) * shown * RAMP.length));
      const light = ground === "light" ? 1 / gain : gain;
      lights[cell] = light;
    }
  }
  lightColors(cells, lights);
};
