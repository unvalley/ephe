export const DAY_MINUTES = 24 * 60;
/** The ruler marks every 20 minutes: 73 ticks from 00:00 to 24:00. */
export const TICK_MINUTES = 20;

export const minutesIntoDay = (date: Date): number => date.getHours() * 60 + date.getMinutes();

/** Whole hours and minutes until midnight. */
export const timeLeftToday = (date: Date): { hours: number; minutes: number } => {
  const left = DAY_MINUTES - minutesIntoDay(date);
  return { hours: Math.floor(left / 60), minutes: left % 60 };
};

/** The time on a 24-hour clock, as the ruler counts the day: "07:20". */
export const clockTime = (date: Date): string =>
  [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");

/** What a tick marks: a quarter of the day, which is also labelled, an hour, or a step between two hours. */
export type TickMark = "quarter" | "hour" | "step";
export type DayTick = { minute: number; mark: TickMark; isPast: boolean };

const tickMark = (minute: number): TickMark => {
  if (minute % (DAY_MINUTES / 4) === 0) return "quarter";
  return minute % 60 === 0 ? "hour" : "step";
};

/** A tick is past once its moment has gone; the 20 minutes under way still count as left. */
export const dayTicks = (now: number): DayTick[] =>
  Array.from({ length: DAY_MINUTES / TICK_MINUTES + 1 }, (_, i) => {
    const minute = i * TICK_MINUTES;
    return { minute, mark: tickMark(minute), isPast: minute <= now };
  });
