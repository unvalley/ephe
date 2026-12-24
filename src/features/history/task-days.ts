import { formatDateKey } from "../../utils/storage";
import type { CompletedTask } from "../editor/tasks/task-storage";

export type TaskDay = { key: string; label: string; tasks: CompletedTask[] };

const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const dayWithYearFormat = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" });

const dayLabel = (date: Date, now: Date): string => {
  const key = formatDateKey(date);
  if (key === formatDateKey(now)) return "Today";
  if (key === formatDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return "Yesterday";
  return (date.getFullYear() === now.getFullYear() ? dayFormat : dayWithYearFormat).format(date);
};

/** Groups tasks by the day they were closed, keeping the order they come in. */
export const groupByDay = (tasks: readonly CompletedTask[], now: Date): TaskDay[] => {
  const days = new Map<string, TaskDay>();
  for (const task of tasks) {
    const closedAt = new Date(task.completedAt);
    const key = formatDateKey(closedAt);
    const day = days.get(key) ?? { key, label: dayLabel(closedAt, now), tasks: [] };
    day.tasks.push(task);
    days.set(key, day);
  }
  return [...days.values()];
};

/** The time a task was closed, on the same 24-hour clock as the day's ruler. */
export const closedTime = (task: CompletedTask): string => {
  const closedAt = new Date(task.completedAt);
  return `${String(closedAt.getHours()).padStart(2, "0")}:${String(closedAt.getMinutes()).padStart(2, "0")}`;
};
