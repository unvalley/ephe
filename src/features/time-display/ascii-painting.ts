/**
 * A painting redrawn as glyphs on a fixed grid, moving the way what it shows moves.
 *
 * The glyphs never travel: each cell changes its glyph and colour in place, and the picture under
 * the grid moves. Kept free of the DOM so it can be tested; `painting-canvas.tsx` puts it on a canvas.
 */
import { type Currents, createRide } from "./currents";
import { hash, noise, type Reading, settle } from "./reading";

/** Sparsest to densest. */
export const RAMP = " .:+*ox%#@";
/** The picture is read at three samples per cell each way: enough for the outline of a boat, and to move it by less than a cell. */
export const SAMPLES = 3;
/** Height over width of a cell, about that of a line of code. */
export const CELL_ASPECT = 1.625;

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
 * - `star` stays put and shines as one, on a beat of its own: its light starts at the core and reaches the
 *   rim a moment later. `radius` is to the rim, in widths of the picture, and `glow` how much the light changes
 * - `float` rides the water in one piece, `bob` up and down; with no `bob` it holds still
 *
 * Moves are applied in order. `glitter`, `star` and `float` take their place over from the moves before them,
 * so put a boat after the water it is on.
 */
export type Move =
  | { kind: "water" | "clouds" | "mist" | "field"; top: number; bottom: number; left?: number }
  | { kind: "glitter"; x: number; width: number; top: number; bottom: number }
  | { kind: "star"; x: number; y: number; radius: number; glow: number }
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

/** How far past its rim a star takes its place over, in radii. */
const STAR_REACH = 1.3;

/** Whether a move can touch the row at `y`. A sky has a dozen stars, and most rows only one or two of them. */
const touches = (step: Move, y: number, tall: number) =>
  step.kind !== "star" || Math.abs(y - step.y) * tall < STAR_REACH * step.radius;

/** `tall` is the height of the picture over its width. */
const move = (out: Reading, step: Move, x: number, y: number, seconds: number, tall: number) => {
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
  if (step.kind === "star") {
    const across = (x - step.x) / step.radius;
    const down = ((y - step.y) * tall) / step.radius;
    if (Math.abs(across) > STAR_REACH) return;
    const far = Math.hypot(across, down);
    const hold = clamp01((STAR_REACH - far) / 0.35);
    if (hold === 0) return;
    const pace = 0.8 + 0.7 * hash(step.x, step.y);
    const beat = seconds * pace + 6.28 * hash(step.y, step.x) - 1.8 * far;
    settle(out, x, y, 1 + step.glow * (Math.sin(beat) + 0.3 * Math.sin(2.3 * beat)), hold);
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

/** All a painting is drawn from: its picture and `toneRange`, and what moves in it. The currents go under the moves. */
export type Scene = {
  picture: Picture;
  tones: readonly [number, number];
  ground: Ground;
  moves: readonly Move[];
  currents?: Currents;
};

/** Fills `cells` with the painting as it looks at `seconds`. The colours are all there from the start; `progress` is the glyphs'. */
export const paintCells = (
  cells: Cells,
  { picture, tones: [weakest, strongest], ground, moves, currents }: Scene,
  seconds: number,
  progress = 1,
): void => {
  const { columns, rows, glyphs, colors } = cells;
  // One of each for the whole frame: this runs for every cell, 20 times a second
  const samples = new Float32Array(SAMPLES * SAMPLES * 3);
  const lights = new Float32Array(columns * rows);
  const tall = (rows * CELL_ASPECT) / columns;
  const ride = currents && createRide(currents, seconds);
  const reading: Reading = { ax: 0, ay: 0, bx: 0, by: 0, mix: 0, gain: 1, flare: 0 };
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) / rows;
    const here = moves.filter((step) => touches(step, y, tall));
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5) / columns;
      const cell = row * columns + column;
      reading.ax = reading.bx = x;
      reading.ay = reading.by = y;
      reading.mix = reading.flare = 0;
      reading.gain = 1;
      ride?.(cell, x, y, reading);
      for (const step of here) move(reading, step, x, y, seconds, tall);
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
