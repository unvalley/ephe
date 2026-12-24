import type { Ground, Move } from "./ascii-painting";
// Not inlined: only the painting of the hour is needed, and the page should not wait for the others
import dusk from "./paintings/dusk.webp?no-inline";
import poppyField from "./paintings/poppy-field.webp?no-inline";
import starryNight from "./paintings/starry-night.webp?no-inline";
import sunrise from "./paintings/sunrise.webp?no-inline";

/**
 * The paintings of the day, all in the public domain and in Art4's catalogue. Each file is a crop
 * squeezed to three samples per cell and graded so its shapes hold as glyphs (see DESIGN.md).
 */
export type DayPainting = {
  /** The hour it takes over from the one before. */
  from: number;
  src: string;
  title: string;
  artist: string;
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
    title: "The Starry Night",
    artist: "Van Gogh",
    ground: "dark",
    moves: [
      { kind: "swirl", x: 0.47, y: 0.46, radius: 0.16 },
      { kind: "stars", top: 0, bottom: 0.45 },
    ],
  },
] as const satisfies readonly DayPainting[];

/** The painting for an hour of the day. The small hours still belong to the night before. */
export const paintingAt = (hour: number): DayPainting =>
  DAY_PAINTINGS.findLast((painting) => painting.from <= hour) ?? DAY_PAINTINGS[DAY_PAINTINGS.length - 1];
