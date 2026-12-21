import type { Extension } from "@codemirror/state";
import { type EditorView, type PluginValue, ViewPlugin } from "@codemirror/view";
import type { PaperMode } from "../../../utils/hooks/use-paper-mode";
import { dotInkColor, EDITOR_LAYOUT } from "./paper-background";

/**
 * A ripple through the dots paper, for no reason but the paper's own: click a
 * blank part of the sheet and a ring spreads from there, pushing each dot it
 * passes a little outward and darkening it, then fades.
 *
 * The dots stay the scroller's background. Only the dots the ring is passing
 * are drawn again, on a canvas below the text: each is covered with the
 * paper's colour where it rests and drawn where the ring has pushed it. Away
 * from the ring nothing is drawn, so the rest of the paper is never touched.
 */

export const RIPPLE = {
  /** How fast the ring spreads, in px per ms. */
  speedPxPerMs: 0.42,
  lifeMs: 1500,
  /** How wide the ring is: a dot this far off its front moves about a third as much. */
  widthPx: 26,
  /** How far the ring pushes a dot outward at its strongest, in px. */
  pushPx: 4,
  /** How much a dot's radius grows on the ring, in px. */
  growPx: 0.9,
  /** How much darker a dot gets on the ring, as the opacity of the darker ink laid over it. */
  ink: 0.35,
} as const;

/** Past this many widths off the front, the ring moves a dot by less than a ten-thousandth. */
const REACH_WIDTHS = 3;
/** Weaker than this, a dot is left to the paper: its change would not show. */
const MIN_WAVE = 0.02;
const CELL_PX = EDITOR_LAYOUT.lineHeightPx;
const DARKER_INK = { light: "rgb(110, 110, 110)", dark: "rgb(170, 170, 170)" } as const;

/** Where a click started a ripple, in paper coordinates: the first dot of the paper is (0, 0). */
export type Ripple = { x: number; y: number; startedAt: number };

export type Bounds = { left: number; top: number; right: number; bottom: number };

/** A dot the ring is moving, at rest at (x, y) in paper coordinates. */
export type MovedDot = { x: number; y: number; dx: number; dy: number; wave: number };

/** How strongly a ripple this old moves a dot this far from where it started, from 0 to 1. */
export const waveAt = (distance: number, age: number): number => {
  if (age < 0 || age >= RIPPLE.lifeMs) return 0;
  const front = (distance - RIPPLE.speedPxPerMs * age) / RIPPLE.widthPx;
  return Math.exp(-front * front) * (1 - age / RIPPLE.lifeMs) ** 1.4;
};

/**
 * The dots inside `bounds` that the ripples move at `now`. Dots sit on every
 * whole cell from the paper's first dot, so only the cells around each ring
 * are visited, never the whole sheet.
 */
export const movedDots = (ripples: readonly Ripple[], now: number, bounds: Bounds): MovedDot[] => {
  const dots = new Map<string, MovedDot>();
  for (const ripple of ripples) {
    const age = now - ripple.startedAt;
    if (age < 0 || age >= RIPPLE.lifeMs) continue;
    const front = RIPPLE.speedPxPerMs * age;
    const reach = RIPPLE.widthPx * REACH_WIDTHS;
    const outer = front + reach;
    const inner = Math.max(0, front - reach);
    const firstColumn = Math.ceil(Math.max(bounds.left, ripple.x - outer) / CELL_PX);
    const lastColumn = Math.floor(Math.min(bounds.right, ripple.x + outer) / CELL_PX);
    const firstRow = Math.ceil(Math.max(bounds.top, ripple.y - outer) / CELL_PX);
    const lastRow = Math.floor(Math.min(bounds.bottom, ripple.y + outer) / CELL_PX);
    for (let column = firstColumn; column <= lastColumn; column++) {
      for (let row = firstRow; row <= lastRow; row++) {
        const x = column * CELL_PX;
        const y = row * CELL_PX;
        const distance = Math.hypot(x - ripple.x, y - ripple.y);
        if (distance < inner || distance > outer) continue;
        const wave = waveAt(distance, age);
        const push = distance === 0 ? 0 : (RIPPLE.pushPx * wave) / distance;
        const key = `${column},${row}`;
        const dot = dots.get(key) ?? { x, y, dx: 0, dy: 0, wave: 0 };
        dot.dx += (x - ripple.x) * push;
        dot.dy += (y - ripple.y) * push;
        dot.wave += wave;
        dots.set(key, dot);
      }
    }
  }
  const moved: MovedDot[] = [];
  for (const dot of dots.values()) {
    if (dot.wave < MIN_WAVE) continue;
    dot.wave = Math.min(1, dot.wave);
    moved.push(dot);
  }
  return moved;
};

// ---------- on the page ----------

const prefersReducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The first dot of the paper on screen: the top-left corner of the first line of text (see `paper-background.ts`). */
const paperOrigin = (view: EditorView) => ({
  x: view.contentDOM.getBoundingClientRect().left + EDITOR_LAYOUT.paddingXPx,
  y: view.documentTop,
});

/**
 * Whether a click landed on the paper rather than on the text: beside the text
 * column, above or below the lines, on an empty line, or past the end of one.
 */
const isBlankPaper = (view: EditorView, x: number, y: number): boolean => {
  const content = view.contentDOM.getBoundingClientRect();
  const slack = CELL_PX / 2;
  if (x < content.left + EDITOR_LAYOUT.paddingXPx - slack) return true;
  if (x > content.right - EDITOR_LAYOUT.paddingXPx + slack) return true;
  const height = y - view.documentTop;
  if (height < 0) return true;
  const line = view.lineBlockAtHeight(height);
  if (height > line.bottom || line.length === 0) return true;
  const end = view.coordsAtPos(line.to, -1);
  return end !== null && y >= end.top && x > end.right + slack;
};

/** The colour the dots sit on: the scroller is clear, so it is whichever ancestor paints one. */
const paperColor = (from: HTMLElement): string => {
  for (let el: HTMLElement | null = from; el; el = el.parentElement) {
    const color = getComputedStyle(el).backgroundColor;
    if (color && color !== "transparent" && !/,\s*0\)$/.test(color)) return color;
  }
  return "#fff";
};

const fillDot = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
};

class PaperRippleView implements PluginValue {
  private ripples: Ripple[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private paper = "#fff";
  private frame = 0;

  constructor(
    private readonly view: EditorView,
    private readonly isDarkMode: boolean,
  ) {
    view.scrollDOM.addEventListener("click", this.onClick);
  }

  private onClick = (event: MouseEvent) => {
    if (event.button !== 0 || event.detail > 1) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // A drag that selected text ends in a click too; only a plain click ripples.
    if (!this.view.state.selection.main.empty) return;
    if (prefersReducedMotion() || !isBlankPaper(this.view, event.clientX, event.clientY)) return;

    const origin = paperOrigin(this.view);
    this.ripples.push({ x: event.clientX - origin.x, y: event.clientY - origin.y, startedAt: performance.now() });
    if (!this.canvas) {
      this.paper = paperColor(this.view.scrollDOM);
      this.canvas = this.mountCanvas();
    }
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private mountCanvas() {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    // Below the text and the selection, above the dots the scroller paints.
    Object.assign(canvas.style, { position: "absolute", zIndex: "-100", pointerEvents: "none" });
    this.view.scrollDOM.prepend(canvas);
    return canvas;
  }

  private tick = () => {
    this.frame = 0;
    const now = performance.now();
    this.ripples = this.ripples.filter((ripple) => now - ripple.startedAt < RIPPLE.lifeMs);
    if (this.ripples.length === 0) {
      this.canvas?.remove();
      this.canvas = null;
      return;
    }
    this.draw(now);
    this.frame = requestAnimationFrame(this.tick);
  };

  private draw(now: number) {
    const { canvas, view } = this;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    // The canvas covers the part of the paper in view, and follows it while scrolling.
    const scroller = view.scrollDOM;
    const box = scroller.getBoundingClientRect();
    const width = scroller.clientWidth;
    const height = scroller.clientHeight;
    const origin = paperOrigin(view);
    const ox = origin.x - (box.left + scroller.clientLeft);
    const oy = origin.y - (box.top + scroller.clientTop);

    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    canvas.style.left = `${scroller.scrollLeft}px`;
    canvas.style.top = `${scroller.scrollTop}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const dots = movedDots(this.ripples, now, { left: -ox - 2, top: -oy - 2, right: width - ox + 2, bottom: height - oy + 2 });

    // Cover every moving dot where it rests first, so no cover lands on a dot already moved.
    ctx.fillStyle = this.paper;
    for (const dot of dots) fillDot(ctx, ox + dot.x, oy + dot.y, 2);

    const ink = dotInkColor(this.isDarkMode);
    const darker = this.isDarkMode ? DARKER_INK.dark : DARKER_INK.light;
    for (const dot of dots) {
      const x = ox + dot.x + dot.dx;
      const y = oy + dot.y + dot.dy;
      const radius = 1 + RIPPLE.growPx * dot.wave;
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink;
      fillDot(ctx, x, y, radius);
      ctx.globalAlpha = RIPPLE.ink * dot.wave;
      ctx.fillStyle = darker;
      fillDot(ctx, x, y, radius);
    }
    ctx.globalAlpha = 1;
  }

  destroy() {
    this.view.scrollDOM.removeEventListener("click", this.onClick);
    if (this.frame) cancelAnimationFrame(this.frame);
    this.canvas?.remove();
  }
}

/** The ripple, on the dots paper only: lines and plain paper have no dots to move. */
export const paperRipple = (paperMode: PaperMode, isDarkMode: boolean): Extension =>
  paperMode === "dots" ? ViewPlugin.define((view) => new PaperRippleView(view, isDarkMode)) : [];
