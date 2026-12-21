import { StateEffect, StateField, type Extension, type Line } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  type PluginValue,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import {
  COLLAPSE_DELAY_MS,
  COLLAPSE_MS,
  columnHiddenAt,
  createSweep,
  FADE_MIX,
  HOLD_MS,
  type InkPixel,
  lastFrameAt,
  mixToward,
  type Particle,
  particleFrame,
  POP,
  SWEEP_MS,
  seedParticle,
  visibleRuns,
} from "./task-flush-dust-motion";

/**
 * Task flush, with the line leaving as dust.
 *
 * The document changes exactly as before: the line is deleted in the same
 * transaction, so saving and undo are untouched. What the reader sees is added
 * on top. A copy of the line's own DOM takes its place as a block widget, so
 * the text looks exactly as it did; its `[x]` pops, and column by column the
 * copy is cut away as the edge reaches it. From that moment the column's pixels
 * — drawn once into a canvas just before the deletion — fly off as dust. Once
 * the dust has lifted, the copy's height closes and the lines below move up.
 */

const FLUSH_USER_EVENT = "delete.taskAutoFlush";
/** Room around the line for the dust to drift into: mostly up and to the right. */
const ROOM = { left: 8, top: 130, right: 170, bottom: 6 } as const;
/** Ink fainter than this is left out. */
const MIN_COVERAGE = 12;
/** Enough for a few wrapped rows; longer lines are thinned out evenly. */
const MAX_PARTICLES = 16000;
const POP_MS = POP.upMs + POP.settleMs;
/** After this the copy of the line is fully cut away. */
const CUT_DONE_MS = HOLD_MS + SWEEP_MS + 100;

type Flush = {
  id: number;
  startedAt: number;
  height: number;
  /** A copy of the line as it was, its `[x]` marked; each widget DOM is cloned from it. */
  template: HTMLElement;
  /** Per CSS pixel column of the line box: when its text is cut away, from the click. */
  hiddenAt: Float64Array;
  /** The copy on screen, while there is one. */
  el: HTMLElement | null;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dpr: number;
  particles: Dust[];
  endsAt: number;
};

type Dust = Particle & { fills: readonly string[] };

// ---------- the copy of the line, which holds its place and then closes ----------

/** Cuts away the columns the edge has reached; null once none are left. */
const cutAway = (el: HTMLElement, flush: Flush, t: number) => {
  const runs = visibleRuns(flush.hiddenAt, t);
  if (runs.length === 1 && runs[0][0] === 0 && runs[0][1] === flush.hiddenAt.length) {
    el.style.clipPath = "";
  } else if (runs.length === 0) {
    el.style.clipPath = "inset(0 0 0 100%)";
  } else {
    const h = flush.height;
    el.style.clipPath = `path("${runs.map(([a, b]) => `M${a} 0H${b}V${h}H${a}Z`).join("")}")`;
  }
};

class FlushedLineWidget extends WidgetType {
  constructor(readonly flush: Flush) {
    super();
  }

  eq(other: FlushedLineWidget) {
    return other.flush.id === this.flush.id;
  }

  get estimatedHeight() {
    return this.flush.height;
  }

  toDOM() {
    const { flush } = this;
    const el = flush.template.cloneNode(true) as HTMLElement;
    el.classList.add("cm-taskFlushed");
    el.setAttribute("aria-hidden", "true");
    Object.assign(el.style, { height: `${flush.height}px`, overflow: "hidden", pointerEvents: "none" });

    const t = performance.now() - flush.startedAt;
    cutAway(el, flush, t);

    const box = el.querySelector<HTMLElement>("[data-flush-box]");
    if (box && t < POP_MS && typeof box.animate === "function") {
      box.animate(
        [
          { transform: "scale(1)", easing: "cubic-bezier(0.2, 0, 0, 1)" },
          { transform: `scale(${POP.peak})`, offset: POP.upMs / POP_MS, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
          { transform: "scale(1)" },
        ],
        { duration: POP_MS, delay: -t },
      );
    }

    const wait = COLLAPSE_DELAY_MS - t;
    const close = () => {
      el.style.transition = `height ${COLLAPSE_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`;
      el.style.height = "0px";
    };
    if (wait > 0) setTimeout(close, wait);
    else el.style.height = "0px";

    flush.el = el;
    return el;
  }

  destroy(dom: HTMLElement) {
    if (this.flush.el === dom) this.flush.el = null;
  }

  ignoreEvent() {
    return true;
  }
}

const addFlushed = StateEffect.define<{ pos: number; flush: Flush }>();
const removeFlushed = StateEffect.define<number>();

const flushedLines = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(lines, tr) {
    // Undo brings the line back; its copy would only double it.
    let next = tr.isUserEvent("undo") ? Decoration.none : lines.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(addFlushed)) {
        const widget = Decoration.widget({ widget: new FlushedLineWidget(e.value.flush), block: true, side: -1 });
        next = next.update({ add: [widget.range(e.value.pos)] });
      } else if (e.is(removeFlushed)) {
        next = next.update({
          filter: (_from, _to, deco) => (deco.spec.widget as FlushedLineWidget).flush.id !== e.value,
        });
      }
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

// ---------- the dust ----------

class DustLayer implements PluginValue {
  private flushes: Flush[] = [];
  private frame = 0;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private destroyed = false;

  constructor(readonly view: EditorView) {}

  update(update: ViewUpdate) {
    if (update.transactions.some((tr) => tr.isUserEvent("undo"))) this.clear();
  }

  start(flush: Flush) {
    this.view.scrollDOM.appendChild(flush.canvas);
    this.flushes.push(flush);
    const closedAt = COLLAPSE_DELAY_MS + COLLAPSE_MS + 40;
    this.later(() => this.view.dispatch({ effects: removeFlushed.of(flush.id) }), closedAt);
    this.schedule();
  }

  private later(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.destroyed) fn();
    }, ms);
    this.timers.add(timer);
  }

  private schedule() {
    if (!this.frame) this.frame = requestAnimationFrame(() => this.tick());
  }

  private tick() {
    this.frame = 0;
    const now = performance.now();
    let closing = false;
    this.flushes = this.flushes.filter((flush) => {
      const t = now - flush.startedAt;
      if (flush.el && t <= CUT_DONE_MS) cutAway(flush.el, flush, t);
      // The copy shrinks by CSS transition; keep the editor's idea of line heights in step with it.
      if (t < COLLAPSE_DELAY_MS + COLLAPSE_MS + 40) closing ||= t >= COLLAPSE_DELAY_MS;
      if (now >= flush.endsAt && t > COLLAPSE_DELAY_MS + COLLAPSE_MS) {
        flush.canvas.remove();
        return false;
      }
      paintDust(flush, t);
      return true;
    });
    if (closing) this.view.requestMeasure();
    if (this.flushes.length > 0) this.schedule();
  }

  private clear() {
    for (const flush of this.flushes) flush.canvas.remove();
    this.flushes = [];
  }

  destroy() {
    this.destroyed = true;
    if (this.frame) cancelAnimationFrame(this.frame);
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.clear();
  }
}

const dustLayer = ViewPlugin.fromClass(DustLayer);

const paintDust = ({ canvas, ctx, dpr, particles }: Flush, t: number) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pixel = 1 / dpr;
  for (const p of particles) {
    const frame = particleFrame(p, t);
    if (!frame) continue;
    const size = frame.scale * pixel;
    ctx.globalAlpha = frame.alpha;
    ctx.fillStyle = p.fills[frame.step];
    ctx.fillRect(frame.x, frame.y, size, size);
  }
  ctx.globalAlpha = 1;
};

// ---------- copying the line ----------

type Glyph = { text: string; rect: DOMRect; font: string; color: string; underline: boolean };

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const graphemes = (text: string): string[] =>
  segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);

/** Every visible character of the line, where the browser drew it and in which face. */
const collectGlyphs = (lineEl: HTMLElement): Glyph[] => {
  const glyphs: Glyph[] = [];
  const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    const parent = node.parentElement;
    if (!parent || !text.trim()) continue;
    const style = getComputedStyle(parent);
    if (style.visibility === "hidden") continue;
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const underline = style.textDecorationLine.includes("underline");
    let offset = 0;
    for (const ch of graphemes(text)) {
      if (ch.trim()) {
        range.setStart(node, offset);
        range.setEnd(node, offset + ch.length);
        const rect = range.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) glyphs.push({ text: ch, rect, font, color: style.color, underline });
      }
      offset += ch.length;
    }
  }
  return glyphs;
};

/** A copy of the line with its `[x]` marked and able to scale, for the pop. */
const copyLine = (lineEl: HTMLElement): HTMLElement => {
  const copy = lineEl.cloneNode(true) as HTMLElement;
  // The pointer has done its work; only the mark itself should pop.
  for (const hover of copy.querySelectorAll(".cm-task-hover")) hover.classList.remove("cm-task-hover");
  const box =Array.from(copy.querySelectorAll<HTMLElement>("*")).find((el) => /^\[[xX]\]$/.test(el.textContent ?? ""));
  if (box) {
    box.dataset.flushBox = "";
    Object.assign(box.style, { display: "inline-block", transformOrigin: "50% 55%" });
  }
  return copy;
};

/** Any CSS colour as RGBA, through the canvas, which understands every syntax the page may use. */
const toRgba = (ctx: CanvasRenderingContext2D, color: string): [number, number, number, number] => {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  ctx.clearRect(0, 0, 1, 1);
  ctx.restore();
  return [r, g, b, a];
};

/** The colour the dust fades toward: whatever the page shows behind the editor. */
const pageColor = (ctx: CanvasRenderingContext2D, from: Element): [number, number, number] => {
  for (let el: Element | null = from; el; el = el.parentElement) {
    const [r, g, b, a] = toRgba(ctx, getComputedStyle(el).backgroundColor);
    if (a > 128) return [r, g, b];
  }
  return [255, 255, 255];
};

const fillsFor = (cache: Map<string, string[]>, rgb: readonly [number, number, number], page: [number, number, number]) => {
  const key = rgb.join(",");
  let fills = cache.get(key);
  if (!fills) {
    fills = FADE_MIX.map((mix) => `rgb(${mixToward(rgb, page, mix).join(",")})`);
    cache.set(key, fills);
  }
  return fills;
};

const prefersReducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let nextFlushId = 0;

/**
 * Copies the line, as DOM for the reader and as pixels for the dust, in a canvas
 * laid over the scroll content on the device-pixel grid.
 */
const prepareFlush = (view: EditorView, line: Line): Flush | null => {
  if (view.scaleX !== 1 || view.scaleY !== 1) return null;
  const lineEl = (() => {
    const { node } = view.domAtPos(line.from);
    const el = node instanceof HTMLElement ? node : node.parentElement;
    return el?.closest<HTMLElement>(".cm-line") ?? null;
  })();
  if (!lineEl) return null;

  const glyphs = collectGlyphs(lineEl);
  if (glyphs.length === 0) return null;
  const lineBox = lineEl.getBoundingClientRect();
  const ink = glyphs.reduce(
    (b, { rect }) => ({
      left: Math.min(b.left, rect.left),
      top: Math.min(b.top, rect.top),
      right: Math.max(b.right, rect.right),
      bottom: Math.max(b.bottom, rect.bottom),
    }),
    { left: Number.POSITIVE_INFINITY, top: Number.POSITIVE_INFINITY, right: 0, bottom: 0 },
  );

  const scroller = view.scrollDOM;
  const frame = scroller.getBoundingClientRect();
  const origin = { left: frame.left - scroller.scrollLeft, top: frame.top - scroller.scrollTop };
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const snap = (v: number) => Math.floor(v * dpr) / dpr;
  // Kept inside the scroll content on the right and below, so the canvas never makes it scroll further.
  const x0 = snap(ink.left - ROOM.left);
  const y0 = snap(ink.top - ROOM.top);
  const x1 = Math.min(ink.right + ROOM.right, frame.left + scroller.clientWidth);
  const y1 = Math.min(ink.bottom + ROOM.bottom, origin.top + scroller.scrollHeight);
  const width = Math.ceil((x1 - x0) * dpr);
  const height = Math.ceil((y1 - y0) * dpr);
  if (width <= 0 || height <= 0) return null;

  const canvas = document.createElement("canvas");
  canvas.className = "cm-taskFlushDust";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = width;
  canvas.height = height;
  Object.assign(canvas.style, {
    position: "absolute",
    left: `${x0 - origin.left}px`,
    top: `${y0 - origin.top}px`,
    width: `${width / dpr}px`,
    height: `${height / dpr}px`,
    pointerEvents: "none",
    zIndex: "2",
  });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  // Draw the line one character at a time where the browser drew it, then read it back as dust.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.textBaseline = "alphabetic";
  const ascents = new Map<string, number>();
  for (const g of glyphs) {
    ctx.font = g.font;
    let ascent = ascents.get(g.font);
    if (ascent === undefined) {
      const m = ctx.measureText("M");
      ascent = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent;
      ascents.set(g.font, ascent);
    }
    ctx.fillStyle = g.color;
    const x = g.rect.left - x0;
    const baseline = g.rect.top - y0 + ascent;
    ctx.fillText(g.text, x, baseline);
    if (g.underline) ctx.fillRect(x, baseline + 2, g.rect.width, 1);
  }
  const data = ctx.getImageData(0, 0, width, height).data;
  const pixels: InkPixel[] = [];
  const firstRow = Math.max(0, Math.floor((ink.top - y0) * dpr) - 2);
  const lastRow = Math.min(height, Math.ceil((ink.bottom - y0) * dpr) + 4);
  for (let py = firstRow; py < lastRow; py++) {
    for (let px = 0; px < width; px++) {
      const i = (py * width + px) * 4;
      const a = data[i + 3];
      if (a > MIN_COVERAGE) pixels.push({ x: px / dpr, y: py / dpr, a: a / 255, rgb: [data[i], data[i + 1], data[i + 2]] });
    }
  }
  if (pixels.length === 0) return null;

  const sweep = createSweep({ left: ink.left - x0, width: ink.right - ink.left }, lineBox.left - x0);
  const page = pageColor(ctx, view.dom);
  const keep = MAX_PARTICLES / pixels.length;
  const fills = new Map<string, string[]>();
  const particles: Dust[] = [];
  for (const pixel of pixels) {
    if (keep < 1 && Math.random() > keep) continue;
    particles.push({ ...seedParticle(pixel, sweep), fills: fillsFor(fills, pixel.rgb, page) });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const hiddenAt = new Float64Array(Math.ceil(lineBox.width));
  for (let column = 0; column < hiddenAt.length; column++) hiddenAt[column] = columnHiddenAt(sweep, column);

  const startedAt = performance.now();
  return {
    id: ++nextFlushId,
    startedAt,
    height: view.lineBlockAt(line.from).height,
    template: copyLine(lineEl),
    hiddenAt,
    el: null,
    canvas,
    ctx,
    dpr,
    particles,
    endsAt: startedAt + lastFrameAt(particles),
  };
};

/**
 * Deletes a closed task's line, with its newline when another line follows, and
 * lets it leave as dust. With Reduce Motion on, or in an editor without the
 * dust layer, the line is simply deleted.
 */
export const flushTaskLine = (view: EditorView, line: Line): void => {
  const changes = { from: line.from, to: line.to + (view.state.doc.lines > line.number ? 1 : 0) };
  const layer = view.plugin(dustLayer);
  let flush: Flush | null = null;
  if (layer && !prefersReducedMotion() && view.state.field(flushedLines, false) !== undefined) {
    try {
      flush = prepareFlush(view, line);
    } catch (e) {
      console.error("[task flush] could not copy the line:", e);
    }
  }

  view.dispatch({
    changes,
    // In the deleted line's place, until the dust has lifted.
    effects: flush ? addFlushed.of({ pos: line.from, flush }) : [],
    // The editor only persists changes that carry a user event
    userEvent: FLUSH_USER_EVENT,
  });

  if (flush && layer) layer.start(flush);
};

export const taskFlushDust: Extension = [flushedLines, dustLayer];
