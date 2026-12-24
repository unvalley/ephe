"use client";

import { useAtomValue } from "jotai";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { footerButtonClassName, footerPanelClassName } from "../../utils/components/footer";
import { cursorColorAtom, getCursorColor } from "../../utils/hooks/use-cursor-color";
import { currentFontValueAtom } from "../../utils/hooks/use-font";
import { type DayPainting, paintingAt } from "./day-paintings";
import { PaintingCanvas } from "./painting-canvas";
import { clockTime, DAY_MINUTES, dayTicks, minutesIntoDay, TICK_MINUTES, timeLeftToday } from "./time-left";

// The ruler: a 1px tick every half hour, 4px apart, so the day is 193px wide. It sits 28px in from the
// panel's edges, so the 00 and 24 labels centred on the end ticks line up with the text below
const TICK_STEP_PX = 4;
const RULER_WIDTH_PX = (DAY_MINUTES / TICK_MINUTES) * TICK_STEP_PX + 1;
const RULER_INSET_PX = 28;
const PANEL_WIDTH_PX = RULER_WIDTH_PX + 2 * RULER_INSET_PX;
/** The picture is stretched this tall behind the ticks, so they show the colours along its foot. */
const TICK_PICTURE_HEIGHT_PX = 240;
const LABEL_HOURS = [0, 6, 12, 18, 24];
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
    backgroundPosition: `0 0, ${-(RULER_INSET_PX + x)}px 100%`,
  };
};

/**
 * What the painting is, over its foot while it is pointed at. Behind the words the glyphs are blurred back
 * into the painting's colour, which keeps them readable. A tap counts as pointing, hence no `group-hover`:
 * Tailwind leaves that out on touch screens.
 */
const PaintingTitle = ({ painting }: { painting: DayPainting }) => (
  <div className="pointer-events-none absolute inset-x-0 bottom-0 opacity-0 transition-opacity duration-200 ease-out [.group:hover_&]:opacity-100">
    <div
      className={`absolute inset-x-0 bottom-0 h-11 mask-t-from-50% backdrop-blur-[5px] ${
        painting.ground === "light" ? "bg-white/40" : "bg-black/45"
      }`}
    />
    <p
      className={`relative truncate px-[22px] pb-1.5 text-right text-[10px] leading-4 ${
        painting.ground === "light" ? "text-ink" : "text-white"
      }`}
    >
      {painting.artist}, <cite>{painting.title}</cite>
    </p>
  </div>
);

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
        {/* The day hangs from the painting's edge as a ruler: the hours gone pale, the hours left in full */}
        <div
          aria-hidden="true"
          className="relative h-[30px] [--tick-shade:rgb(0_0_0/0.5)] dark:[--tick-shade:rgb(255_255_255/0.45)]"
          style={{ width: RULER_WIDTH_PX, marginInline: RULER_INSET_PX }}
        >
          {/* The ticks grow as one, which is one animation rather than 49 */}
          <div className={`origin-top motion-reduce:animate-none ${showTooltip ? "animate-tick-grow" : ""}`}>
            {dayTicks(minute).map((tick) => (
              <span
                key={tick.minute}
                className={`absolute top-0 w-px ${tick.isHour ? "h-3" : "h-1.5"} ${tick.isPast ? "opacity-35" : ""}`}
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
          {LABEL_HOURS.map((hour) => (
            <span
              key={hour}
              className="absolute bottom-0 -translate-x-1/2 text-[10px] leading-3 text-ink-subtle dark:text-night-subtle"
              style={{ left: rulerX(hour * 60), fontFamily }}
            >
              {String(hour).padStart(2, "0")}
            </span>
          ))}
        </div>
        <div className="mt-3 mb-3.5 px-[22px]">
          {/* Written in the page's own font and size, as if typed: the numbers in ink, the words muted */}
          <div
            className="flex justify-between text-base leading-6 whitespace-nowrap text-ink dark:text-neutral-50"
            style={{ fontFamily }}
          >
            <p>
              {left.hours}
              <span className="text-ink-subtle dark:text-night-subtle">h</span> {left.minutes}
              <span className="text-ink-subtle dark:text-night-subtle">m left</span>
            </p>
            {/* The time itself, muted, as what is left comes first. It ends where the ruler's 24 does */}
            <time className="text-ink-subtle dark:text-night-subtle">{clockTime(now)}</time>
          </div>
        </div>
      </div>
    </div>
  );
};
