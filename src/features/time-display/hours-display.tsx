"use client";

import { useAtomValue } from "jotai";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { footerButtonClassName, footerPanelClassName } from "../../utils/components/footer";
import { cursorColorAtom, getCursorColor } from "../../utils/hooks/use-cursor-color";
import { currentFontValueAtom } from "../../utils/hooks/use-font";
import { taskStorage } from "../editor/tasks/task-storage";
import { closedMinutesToday, DAY_MINUTES, dayTicks, minutesIntoDay, TICK_MINUTES, timeLeftToday } from "./time-left";

// The ruler: a 1px tick every half hour, 4px apart, so the day is 193px wide. It sits 6px in,
// so the 00 and 24 labels centred on the end ticks line up with the text above
const TICK_STEP_PX = 4;
const RULER_WIDTH_PX = (DAY_MINUTES / TICK_MINUTES) * TICK_STEP_PX + 1;
const LABEL_HOURS = [0, 6, 12, 18, 24];
const CLOCK_INTERVAL_MS = 30_000;

/** Where a minute of the day falls on the ruler, at the centre of a 1px tick. */
const rulerX = (minute: number) => (minute / TICK_MINUTES) * TICK_STEP_PX + 0.5;

export const HoursDisplay = () => {
  const [showTooltip, setShowTooltip] = useState(false);
  // The clock lives in state: render stays pure, and it moves on its own every half minute
  const [now, setNow] = useState(() => new Date());
  const [closedMinutes, setClosedMinutes] = useState<number[]>([]);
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

  // Read today's closed tasks when the panel opens
  const openTooltip = () => {
    const current = new Date();
    setNow(current);
    setClosedMinutes(closedMinutesToday(taskStorage.getAll(), current));
    setShowTooltip(true);
  };

  const formattedToday = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const minute = minutesIntoDay(now);
  const left = timeLeftToday(now);
  const caretStyle = {
    left: rulerX(minute),
    "--caret-light": caret.valueLight,
    "--caret-dark": caret.valueDark,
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
        className={`${footerPanelClassName} absolute right-0 bottom-full mb-2 origin-bottom-right px-[22px] pt-4 pb-4 transition-[opacity,translate,scale] duration-200 ease-out-expo select-none ${
          showTooltip
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-1.5 scale-[0.98] opacity-0"
        }`}
        onMouseLeave={() => setShowTooltip(false)}
      >
        {/* Written in the page's own font and size, as if typed: the numbers in ink, the words muted */}
        <p className="text-base leading-6 whitespace-nowrap text-ink dark:text-neutral-50" style={{ fontFamily }}>
          {left.hours}
          <span className="text-ink-subtle dark:text-night-subtle">h</span> {left.minutes}
          <span className="text-ink-subtle dark:text-night-subtle">m left</span>
        </p>
        <div aria-hidden="true" className="relative mx-1.5 mt-3 h-[34px]" style={{ width: RULER_WIDTH_PX }}>
          {closedMinutes.map((closedAt) => (
            <span
              key={closedAt}
              className="absolute top-0 size-[3px] -translate-x-1/2 rounded-full bg-ink-subtle dark:bg-night-subtle"
              style={{ left: rulerX(closedAt) }}
            />
          ))}
          {dayTicks(minute).map((tick) => (
            <span
              key={tick.minute}
              className={`absolute bottom-3.5 w-px ${tick.isHour ? "h-3" : "h-1.5"} ${
                tick.isPast ? "bg-ink-faint dark:bg-night-faint" : "bg-ink-muted dark:bg-night-muted"
              }`}
              style={{ left: rulerX(tick.minute) - 0.5 }}
            />
          ))}
          {/* Now is the editor's caret, in the cursor colour picked in the System menu */}
          <span
            className="absolute bottom-[13px] h-4 w-[1.5px] -translate-x-1/2 animate-caret-blink bg-(--caret-light) motion-reduce:animate-none dark:bg-(--caret-dark)"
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
      </div>
    </div>
  );
};
