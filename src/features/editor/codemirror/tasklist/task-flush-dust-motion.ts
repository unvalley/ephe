/**
 * The motion of a flushed task, kept free of the DOM so it can be tested.
 *
 * Its `[x]` pops first. Then the line comes apart from the left — slowly at the
 * box, then in a rush, with a ragged edge — and each pixel rides one shared
 * breeze up and to the right, fading toward the page as it thins. Times are in
 * milliseconds from the click; lengths are in CSS pixels.
 *
 * Until the edge reaches a column the reader sees the line's own text; from
 * then on, its pixels are dust. Nothing is drawn twice, and nothing goes
 * missing.
 */

/** From the click until the line starts to come apart, while the `[x]` pops. */
export const HOLD_MS = 170;
/** How long the edge takes to cross the line. */
export const SWEEP_MS = 480;
/** The pop of the `[x]`: up quickly, then back with a slight bounce. */
export const POP = { upMs: 60, settleMs: 170, peak: 1.28 } as const;
/** When the lines below start to close the gap, once the dust has lifted off. */
export const COLLAPSE_DELAY_MS = HOLD_MS + SWEEP_MS + 100;
export const COLLAPSE_MS = 560;

/** The longest a pixel waits after its column is reached, so the edge looks grainy rather than cut. */
const GRAIN_MS = 34;

/** One pixel of the line as it was drawn, in the dust layer's coordinates. */
export type InkPixel = {
  x: number;
  y: number;
  /** Coverage, 0–1. */
  a: number;
  rgb: readonly [number, number, number];
};

export type Particle = InkPixel & {
  /** When the text in this pixel's column gives way to dust. */
  shownFrom: number;
  /** When this pixel leaves, counted from the end of the hold. */
  release: number;
  life: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  swirl: number;
  /** Phase of the breeze, shared by the whole line so neighbouring pixels drift together. */
  breeze: number;
  /** How much the pixel swells mid-flight; a few become larger flakes. */
  swell: number;
};

/** Where the line sits in the dust layer, and the shared randomness of one flush. */
export type Sweep = {
  /** Left end and width of the line's ink. */
  left: number;
  width: number;
  /** Left edge of the line box; its whole CSS pixels are the columns the text is hidden by. */
  columnOrigin: number;
  /** Phases of the ragged edge. */
  edgePhase: readonly [number, number];
  breeze: number;
};

export const createSweep = (
  ink: { left: number; width: number },
  columnOrigin: number,
  random: () => number = Math.random,
): Sweep => ({
  left: ink.left,
  width: Math.max(ink.width, 1),
  columnOrigin,
  edgePhase: [random() * Math.PI * 2, random() * Math.PI * 2],
  breeze: random() * Math.PI * 2,
});

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

/** How far along the line a point is, 0 at its left end and 1 at its right. */
const progressAlong = (sweep: Sweep, x: number): number => clamp01((x - sweep.left) / sweep.width);

/** Two slow waves across the line, so the edge is torn rather than straight. */
const raggedEdge = (sweep: Sweep, x: number): number => {
  const column = x - sweep.left;
  return 18 * Math.sin(column * 0.23 + sweep.edgePhase[0]) + 10 * Math.sin(column * 0.61 + sweep.edgePhase[1]);
};

/**
 * When the edge reaches `x`, counted from the end of the hold. The square root
 * makes it start slowly at the box the reader just clicked, then rush through
 * the text.
 */
export const edgeArrival = (sweep: Sweep, x: number): number =>
  Math.max(0, SWEEP_MS * Math.sqrt(progressAlong(sweep, x)) + raggedEdge(sweep, x));

/** When the text in one column of the line box is hidden, counted from the click. */
export const columnHiddenAt = (sweep: Sweep, column: number): number =>
  HOLD_MS + edgeArrival(sweep, sweep.columnOrigin + column);

/** The columns whose text still shows at `t`, as [from, to) runs. */
export const visibleRuns = (hiddenAt: ArrayLike<number>, t: number): Array<[number, number]> => {
  const runs: Array<[number, number]> = [];
  let start = -1;
  for (let column = 0; column < hiddenAt.length; column++) {
    const visible = t < hiddenAt[column];
    if (visible && start < 0) start = column;
    if (!visible && start >= 0) {
      runs.push([start, column]);
      start = -1;
    }
  }
  if (start >= 0) runs.push([start, hiddenAt.length]);
  return runs;
};

export const seedParticle = (pixel: InkPixel, sweep: Sweep, random: () => number = Math.random): Particle => {
  const along = progressAlong(sweep, pixel.x);
  const shownFrom = columnHiddenAt(sweep, Math.floor(pixel.x - sweep.columnOrigin));
  const flake = random() < 0.08;
  return {
    ...pixel,
    shownFrom,
    // Never before its column is hidden, so the dust cannot leave from text that is still there.
    release: Math.max(shownFrom - HOLD_MS, edgeArrival(sweep, pixel.x)) + random() * GRAIN_MS,
    life: 650 + random() * 650,
    // Pixels the edge reaches later leave faster, as if the rush carried them.
    vx: (0.012 + random() * 0.024) * (0.7 + 0.6 * along),
    vy: -(0.014 + random() * 0.04),
    ax: 0.00003 + random() * 0.00005,
    ay: -(0.00003 + random() * 0.00003),
    swirl: 4 + random() * 5,
    breeze: sweep.breeze,
    swell: flake ? 0.8 + random() * 1 : random() * 0.35,
  };
};

/** How far toward the page each of the four fade steps mixes a pixel's colour. */
export const FADE_MIX = [0, 0.25, 0.45, 0.65] as const;
export type FadeStep = 0 | 1 | 2 | 3;

export const mixToward = (
  rgb: readonly [number, number, number],
  page: readonly [number, number, number],
  amount: number,
): [number, number, number] => [
  Math.round(rgb[0] + (page[0] - rgb[0]) * amount),
  Math.round(rgb[1] + (page[1] - rgb[1]) * amount),
  Math.round(rgb[2] + (page[2] - rgb[2]) * amount),
];

export type ParticleFrame = {
  x: number;
  y: number;
  /** Side of the square, as a multiple of one device pixel. */
  scale: number;
  alpha: number;
  step: FadeStep;
};

/**
 * Where a particle is drawn `t` ms after the click, or null while the line's
 * own text still covers it and once it has faded out.
 */
export const particleFrame = (p: Particle, t: number): ParticleFrame | null => {
  if (t < p.shownFrom) return null;
  const flying = t - HOLD_MS - p.release;
  if (flying < 0) return { x: p.x, y: p.y, scale: 1, alpha: p.a, step: 0 };
  const k = flying / p.life;
  if (k >= 1) return null;
  const swirl = p.swirl * k;
  const x =
    p.x + p.vx * flying + 0.5 * p.ax * flying * flying + swirl * Math.sin(p.y * 0.09 + flying * 0.004 + p.breeze);
  const y =
    p.y + p.vy * flying + 0.5 * p.ay * flying * flying + swirl * 0.7 * Math.cos(p.x * 0.06 + flying * 0.0035 + p.breeze);
  return {
    x,
    y,
    scale: 1 + p.swell * 2 * Math.sin(Math.PI * k),
    alpha: p.a * (1 - k) ** 1.6,
    step: Math.min(3, Math.floor(k * 4)) as FadeStep,
  };
};

/** The latest moment any particle of a flush is still visible. */
export const lastFrameAt = (particles: readonly Particle[]): number =>
  particles.reduce((end, p) => Math.max(end, HOLD_MS + p.release + p.life), HOLD_MS + SWEEP_MS);
