import type { Ground, Move } from "./ascii-painting";
// Not inlined: only the painting of the hour is needed, and the page should not wait for the others
import dusk from "./paintings/dusk.webp?no-inline";
import poppyField from "./paintings/poppy-field.webp?no-inline";
import starryNight from "./paintings/starry-night.webp?no-inline";
import starryNightStrokes from "./paintings/starry-night-strokes.webp?no-inline";
import sunrise from "./paintings/sunrise.webp?no-inline";

/**
 * The paintings of the day, all in the public domain and in Art4's catalogue. Each file is a crop
 * squeezed to three samples per cell and graded so its shapes hold as glyphs (see DESIGN.md).
 */
export type DayPainting = {
  /** The hour it takes over from the one before. */
  from: number;
  src: string;
  /** The map of its brush strokes (see `currents.ts`), if its sky runs along them. */
  strokes?: string;
  title: string;
  artist: string;
  /** Pixels from the title to the artist, where the usual few would put a name over what the painting is about. */
  titleGap?: number;
  /** Light by day and dark once the sun is down, so the panel itself says how late it is. */
  ground: Ground;
  /** Places are fractions of the crop, from its top left. */
  moves: readonly Move[];
};

export const DAY_PAINTINGS = [
  {
    from: 5,
    src: sunrise,
    title: "Impression, Sunrise",
    artist: "Monet",
    // The sun rises between the two
    titleGap: 36,
    ground: "light",
    moves: [
      { kind: "mist", top: 0, bottom: 0.52 },
      { kind: "water", top: 0.53, bottom: 1 },
      { kind: "glitter", x: 0.548, width: 0.1, top: 0.45, bottom: 1 },
      // The boat behind, then the one in front with its rower. Its reflection is left to the water
      { kind: "float", x: 0.155, y: 0.645, width: 0.14, height: 0.14, bob: 0.008 },
      { kind: "float", x: 0.385, y: 0.785, width: 0.14, height: 0.21, bob: 0.016 },
      // The sun, which nothing moves
      { kind: "float", x: 0.548, y: 0.097, width: 0.055, height: 0.13, bob: 0 },
    ],
  },
  {
    from: 10,
    src: poppyField,
    title: "The Poppy Field near Argenteuil",
    artist: "Monet",
    ground: "light",
    moves: [
      { kind: "clouds", top: 0, bottom: 0.42, left: 0.5 },
      { kind: "field", top: 0.58, bottom: 1 },
    ],
  },
  {
    from: 16,
    src: dusk,
    title: "San Giorgio Maggiore at Dusk",
    artist: "Monet",
    ground: "dark",
    moves: [{ kind: "water", top: 0.72, bottom: 1 }],
  },
  {
    from: 19,
    src: starryNight,
    strokes: starryNightStrokes,
    title: "The Starry Night",
    artist: "Van Gogh",
    ground: "dark",
    moves: [
      // The eleven stars, then the moon, whose light is steadier
      { kind: "star", x: 0.108, y: 0.025, radius: 0.045, glow: 0.3 },
      { kind: "star", x: 0.23, y: 0.008, radius: 0.024, glow: 0.3 },
      { kind: "star", x: 0.237, y: 0.21, radius: 0.037, glow: 0.3 },
      { kind: "star", x: 0.344, y: 0.018, radius: 0.036, glow: 0.3 },
      { kind: "star", x: 0.411, y: 0.055, radius: 0.024, glow: 0.3 },
      { kind: "star", x: 0.61, y: 0.082, radius: 0.05, glow: 0.3 },
      { kind: "star", x: 0.706, y: 0.293, radius: 0.044, glow: 0.3 },
      { kind: "star", x: 0.325, y: 0.428, radius: 0.027, glow: 0.3 },
      { kind: "star", x: 0.046, y: 0.607, radius: 0.023, glow: 0.3 },
      { kind: "star", x: 0.132, y: 0.646, radius: 0.03, glow: 0.3 },
      { kind: "star", x: 0.354, y: 0.722, radius: 0.068, glow: 0.3 },
      { kind: "star", x: 0.892, y: 0.21, radius: 0.1, glow: 0.12 },
    ],
  },
] as const satisfies readonly DayPainting[];

/** The painting for an hour of the day. The small hours still belong to the night before. */
export const paintingAt = (hour: number): DayPainting =>
  DAY_PAINTINGS.findLast((painting) => painting.from <= hour) ?? DAY_PAINTINGS[DAY_PAINTINGS.length - 1];
