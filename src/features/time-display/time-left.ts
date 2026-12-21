import { formatDateKey } from "../../utils/storage";
import type { CompletedTask } from "../editor/tasks/task-storage";

export const DAY_MINUTES = 24 * 60;
/** The ruler marks every half hour: 49 ticks from 00:00 to 24:00. */
export const TICK_MINUTES = 30;

export const minutesIntoDay = (date: Date): number => date.getHours() * 60 + date.getMinutes();

/** Whole hours and minutes until midnight. */
export const timeLeftToday = (date: Date): { hours: number; minutes: number } => {
  const left = DAY_MINUTES - minutesIntoDay(date);
  return { hours: Math.floor(left / 60), minutes: left % 60 };
};

export type DayTick = { minute: number; isHour: boolean; isPast: boolean };

/** A tick is past once its moment has gone; the half hour under way still counts as left. */
export const dayTicks = (now: number): DayTick[] =>
  Array.from({ length: DAY_MINUTES / TICK_MINUTES + 1 }, (_, i) => {
    const minute = i * TICK_MINUTES;
    return { minute, isHour: minute % 60 === 0, isPast: minute <= now };
  });

/** The minutes of the day in which tasks were closed today, each once: tasks closed in the same minute share a dot. */
export const closedMinutesToday = (tasks: CompletedTask[], now: Date): number[] => {
  const today = formatDateKey(now);
  const minutes = tasks.flatMap((task) => {
    const completedAt = new Date(task.completedAt);
    return formatDateKey(completedAt) === today ? [minutesIntoDay(completedAt)] : [];
  });
  return [...new Set(minutes)];
};
