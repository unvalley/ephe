import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  CELL_ASPECT,
  createCells,
  type Ground,
  type Picture,
  paintCells,
  RAMP,
  SAMPLES,
  type Scene,
  toneRange,
} from "./ascii-painting";
import { traceCurrents } from "./currents";
import type { DayPainting } from "./day-paintings";

const COLUMNS = 71;
const ROWS = 24;
/** How far across its em a glyph of the font reaches, so one fills the width of its cell. */
const GLYPH_WIDTH_EM = 0.6;
const FONT_FAMILY = 'Menlo, ui-monospace, "SF Mono", "DejaVu Sans Mono", Consolas, monospace';
/** The rest between two frames, for about 20 a second: glyphs that change more often shimmer rather than move. */
const REST_MS = 40;
/** Also how long the caret takes to reach now (`caret-arrive` in globals.css). */
const DEVELOP_MS = 900;
/** The painting's own colour is on both sides of a glyph: paler or darker as the ground, and the other way for the glyph. */
const SHADES: Record<Ground, { ground: (channel: number) => number; glyph: (channel: number) => number }> = {
  light: {
    ground: (channel) => channel + (255 - channel) * 0.3 * Math.sqrt(channel / 255),
    glyph: (channel) => channel * 0.55,
  },
  dark: { ground: (channel) => channel * 0.6, glyph: (channel) => Math.min(255, channel * 1.35 + 18) },
};

/** The pixels of the image at `src`, drawn at this size. */
const loadPicture = async (src: string, width: number, height: number): Promise<Picture> => {
  const image = new Image();
  image.src = src;
  await image.decode();
  const context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas to read the painting with");
  context.drawImage(image, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
};

const loadScene = async ({ src, strokes, ground, moves }: DayPainting): Promise<Scene> => {
  const [picture, map] = await Promise.all([
    loadPicture(src, COLUMNS * SAMPLES, ROWS * SAMPLES),
    strokes ? loadPicture(strokes, COLUMNS, ROWS) : undefined,
  ]);
  const currents = map && traceCurrents(map, CELL_ASPECT);
  return { picture, tones: toneRange(picture, ground), ground, moves, currents };
};

/** An image with one pixel for each colour of the painting. */
const createLayer = () => {
  const canvas = new OffscreenCanvas(COLUMNS * SAMPLES, ROWS * SAMPLES);
  const context = canvas.getContext("2d");
  if (!context) return null;
  return { canvas, context, pixels: context.createImageData(canvas.width, canvas.height) };
};

/** Returns a function that draws one frame of the painting on `canvas`, sized to its box. */
const createPainter = (canvas: HTMLCanvasElement, scene: Scene) => {
  const context = canvas.getContext("2d");
  const ground = createLayer();
  const ink = createLayer();
  if (!context || !ground || !ink) return null;

  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  const cellHeight = canvas.height / ROWS;
  context.font = `700 ${canvas.width / COLUMNS / GLYPH_WIDTH_EM}px ${FONT_FAMILY}`;
  // A row of glyphs is drawn as one string, so it is fitted to the width of its cells whatever the font
  const fit = canvas.width / context.measureText("@".repeat(COLUMNS)).width;
  // Only the shapes count, but browsers draw light text thinner than dark
  context.fillStyle = scene.ground === "light" ? "#000" : "#fff";

  const cells = createCells(COLUMNS, ROWS);
  const shade = SHADES[scene.ground];
  // Worked out once for each value a channel can have: a frame looks up some 90,000 of them
  const groundOf = Uint8ClampedArray.from({ length: 256 }, (_, channel) => shade.ground(channel));
  const inkOf = Uint8ClampedArray.from({ length: 256 }, (_, channel) => shade.glyph(channel));
  const fill = (target: ImageData, colors: Uint8ClampedArray, shades: Uint8ClampedArray) => {
    for (let i = 0; i < colors.length; i += 4) {
      target.data[i] = shades[colors[i]];
      target.data[i + 1] = shades[colors[i + 1]];
      target.data[i + 2] = shades[colors[i + 2]];
      target.data[i + 3] = 255;
    }
  };

  return (seconds: number, progress: number) => {
    paintCells(cells, scene, seconds, progress);
    const { glyphs, colors } = cells;
    fill(ink.pixels, colors, inkOf);
    fill(ground.pixels, colors, groundOf);
    ground.context.putImageData(ground.pixels, 0, 0);
    ink.context.putImageData(ink.pixels, 0, 0);

    // Setting a colour for each glyph is what costs, so a frame is three layers instead: the shapes of all
    // the glyphs, their colours laid into those shapes, and the ground behind
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(fit, 0, 0, 1, 0, 0);
    for (let row = 0; row < ROWS; row++) {
      let line = "";
      for (let column = 0; column < COLUMNS; column++) line += RAMP[glyphs[row * COLUMNS + column]];
      context.fillText(line, 0, (row + 0.76) * cellHeight);
    }
    context.resetTransform();
    context.globalCompositeOperation = "source-in";
    context.drawImage(ink.canvas, 0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = "destination-over";
    context.drawImage(ground.canvas, 0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = "source-over";
  };
};

/**
 * A painting as moving glyphs. They come up over its colours each time `isOpen` turns true, and stop when
 * it turns false. Give it a `key` of the painting's `src`, so a new painting starts afresh.
 */
export const PaintingCanvas = ({ painting, isOpen }: { painting: DayPainting; isOpen: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    let isCurrent = true;
    loadScene(painting)
      .then((loaded) => {
        if (isCurrent) setScene(loaded);
      })
      .catch((error) => console.error("Failed to load the painting:", error));
    return () => {
      isCurrent = false;
    };
  }, [painting]);

  useEffect(() => {
    if (!isOpen || !scene || !canvasRef.current) return;
    const draw = createPainter(canvasRef.current, scene);
    if (!draw) return;
    if (prefersReducedMotion) {
      draw(0, 1);
      return;
    }

    const startedAt = performance.now();
    let frame = 0;
    let rest = 0;
    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startedAt);
      draw(elapsed / 1000, Math.min(1, elapsed / DEVELOP_MS));
      // A timer rather than a request for every frame, which would wake the page up to 120 times a second
      rest = window.setTimeout(() => {
        frame = requestAnimationFrame(tick);
      }, REST_MS);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(rest);
    };
  }, [isOpen, scene, prefersReducedMotion]);

  return (
    <div aria-hidden="true">
      {/* Its cells keep to CELL_ASPECT at 249px wide, to within 1%, and the ruler below starts on a whole pixel */}
      <canvas ref={canvasRef} className="block h-34 w-full" />
    </div>
  );
};
