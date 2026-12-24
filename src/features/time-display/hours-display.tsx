"use client";

import { useAtomValue } from "jotai";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { footerButtonClassName, footerPanelClassName } from "../../utils/components/footer";
import { cursorColorAtom, getCursorColor } from "../../utils/hooks/use-cursor-color";
import { currentFontValueAtom } from "../../utils/hooks/use-font";
import { type DayPainting, paintingAt } from "./day-paintings";
import { PaintingCanvas } from "./painting-canvas";
import {
  clockTime,
  DAY_MINUTES,
  dayTicks,
  minutesIntoDay,
  TICK_MINUTES,
  type TickMark,
  timeLeftToday,
} from "./time-left";

// The ruler: a 1px tick every 20 minutes, 3px apart, so the day is 217px wide. It sets the panel's width, and
// everything under the painting starts and ends with it, 16px in from the edges
const TICK_STEP_PX = 3;
const RULER_WIDTH_PX = (DAY_MINUTES / TICK_MINUTES) * TICK_STEP_PX + 1;
const INSET_PX = 16;
const PANEL_WIDTH_PX = RULER_WIDTH_PX + 2 * INSET_PX;
/** The picture is stretched this tall behind the ticks, so they show the colours along its foot. */
const TICK_PICTURE_HEIGHT_PX = 240;
const TICK_HEIGHTS: Record<TickMark, string> = { quarter: "h-3", hour: "h-2", step: "h-1" };
const CLOCK_INTERVAL_MS = 30_000;

/** Where a minute of the day falls on the ruler, at the centre of a 1px tick. */
const rulerX = (minute: number) => (minute / TICK_MINUTES) * TICK_STEP_PX + 0.5;

/** A tick is a sliver of the painting, as if it ran on below its edge, shaded to stand out from the panel. */
const tickStyle = (minute: number, src: string): CSSProperties => {
  const x = rulerX(minute) - 0.5;
  return {
    left: x,
    backgroundImage: `linear-gradient(var(--tick-shade), var(--tick-shade)), url("${src}")`,
    backgroundSize: `auto, ${PANEL_WIDTH_PX}px ${TICK_PICTURE_HEIGHT_PX}px`,
    backgroundPosition: `0 0, ${-(INSET_PX + x)}px 100%`,
  };
};

/** The end labels stay inside the ruler, so 00 starts and 24 ends where the rest of the panel does. */
const labelShift = (minute: number) => {
  if (minute === 0) return "";
  return minute === DAY_MINUTES ? "-translate-x-full" : "-translate-x-1/2";
};

/**
 * What the painting is, on one line at its top left while it is pointed at. That is mostly sky in all four, so the
 * moon, the boats and the walkers stay clear. Only behind the words are the glyphs blurred back into the painting's
 * colour. That blur fades by itself, as inside something fading it has nothing behind it to blur, so the words fade
 * by their colour. A tap counts as pointing, hence no `group-hover`: Tailwind leaves that out on touch screens.
 */
const PaintingTitle = ({ painting }: { painting: DayPainting }) => {
  const words = `relative text-transparent transition-colors duration-200 ease-out before:absolute before:-inset-x-3 before:-inset-y-1.5 before:-z-10 before:mask-y-from-65% before:mask-x-from-[calc(100%-14px)] before:opacity-0 before:backdrop-blur-[4px] before:transition-opacity before:duration-200 before:ease-out [.group:hover_&]:before:opacity-100 ${
    painting.ground === "light"
      ? "before:bg-white/45 [.group:hover_&]:text-ink"
      : "before:bg-black/45 [.group:hover_&]:text-white"
  }`;
  return (
    <p
      className="pointer-events-none absolute top-3 left-4 isolate flex text-[11px] leading-3.5 whitespace-nowrap"
      style={{ gap: painting.titleGap ?? 6 }}
    >
      <cite className={words}>{painting.title}</cite>
      <span className={words}>{painting.artist}</span>
    </p>
  );
};

export const HoursDisplay = () => {
  const [showTooltip, setShowTooltip] = useState(false);
  // The clock lives in state: render stays pure, and it moves on its own every half minute
  const [now, setNow] = useState(() => new Date());
  const tooltipRef = useRef<HTMLDivElement>(null);
  const fontFamily = useAtomValue(currentFontValueAtom);
  const caret = getCursorColor(useAtomValue(cursorColorAtom));

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), CLOCK_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  // Close tooltip when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (tooltipRef.current && !tooltipRef.current.contains(event.target as Node)) {
        setShowTooltip(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const openTooltip = () => {
    setNow(new Date());
    setShowTooltip(true);
  };

  const formattedToday = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const minute = minutesIntoDay(now);
  const left = timeLeftToday(now);
  const ticks = dayTicks(minute);
  const painting = paintingAt(now.getHours());
  const caretStyle = {
    left: rulerX(minute),
    "--caret-light": caret.valueLight,
    "--caret-dark": caret.valueDark,
    "--caret-travel": `${-rulerX(minute)}px`,
  } as CSSProperties;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => (showTooltip ? setShowTooltip(false) : openTooltip())}
        onMouseEnter={() => {
          if (!showTooltip) openTooltip();
        }}
        className={footerButtonClassName}
      >
        {formattedToday}
      </button>

      {/* biome-ignore lint/a11y/noStaticElementInteractions: tooltip needs mouse events */}
      <div
        ref={tooltipRef}
        className={`${footerPanelClassName} absolute right-0 bottom-full mb-2 origin-bottom-right overflow-hidden transition-[opacity,translate,scale] duration-200 ease-out-expo select-none ${
          showTooltip
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-1.5 scale-[0.98] opacity-0"
        }`}
        onMouseLeave={() => setShowTooltip(false)}
      >
        {/* The hour of the day as a painting, one each for morning, day, dusk and night */}
        <div className="group relative">
          <PaintingCanvas key={painting.src} painting={painting} isOpen={showTooltip} />
          <PaintingTitle painting={painting} />
        </div>
        <div className="pb-3" style={{ width: RULER_WIDTH_PX, marginInline: INSET_PX }}>
          {/* The day hangs from the painting's edge as a ruler: the hours gone pale, the hours left in full */}
          <div
            aria-hidden="true"
            className="relative h-7 [--tick-shade:rgb(0_0_0/0.5)] dark:[--tick-shade:rgb(255_255_255/0.45)]"
          >
            {/* The ticks grow as one, which is one animation rather than 73 */}
            <div className={`origin-top motion-reduce:animate-none ${showTooltip ? "animate-tick-grow" : ""}`}>
              {ticks.map((tick) => (
                <span
                  key={tick.minute}
                  className={`absolute top-0 w-px ${TICK_HEIGHTS[tick.mark]} ${tick.isPast ? "opacity-35" : ""}`}
                  style={tickStyle(tick.minute, painting.src)}
                />
              ))}
            </div>
            {/* Now is the editor's caret, in the cursor colour picked in the System menu. It crosses the
                hours already gone as the painting develops, so it has further to go the later it is */}
            <span
              className={`absolute top-0 h-4 w-[1.5px] -translate-x-1/2 bg-(--caret-light) motion-reduce:animate-none dark:bg-(--caret-dark) ${
                showTooltip ? "animate-caret-arrive" : ""
              }`}
              style={caretStyle}
            />
            <div className="text-[10px] leading-3 text-ink-subtle dark:text-night-subtle" style={{ fontFamily }}>
              {ticks
                .filter((tick) => tick.mark === "quarter")
                .map(({ minute }) => (
                  <span
                    key={minute}
                    className={`absolute bottom-0 ${labelShift(minute)}`}
                    style={{ left: (minute / DAY_MINUTES) * RULER_WIDTH_PX }}
                  >
                    {String(minute / 60).padStart(2, "0")}
                  </span>
                ))}
            </div>
          </div>
          {/* Written in the page's own font and size, as if typed: the numbers in ink, the words muted */}
          <div
            className="mt-2 flex items-baseline justify-between text-base leading-6 whitespace-nowrap text-ink dark:text-neutral-50"
            style={{ fontFamily }}
          >
            <p>
              {left.hours}
              <span className="text-ink-subtle dark:text-night-subtle">h</span> {left.minutes}
              <span className="text-ink-subtle dark:text-night-subtle">m left</span>
            </p>
            {/* The time itself, smaller and muted, as what is left comes first */}
            <time className="text-xs text-ink-muted dark:text-night-muted">{clockTime(now)}</time>
          </div>
        </div>
      </div>
    </div>
  );
};
