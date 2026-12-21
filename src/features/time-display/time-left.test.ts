import { describe, expect, test } from "vitest";
import type { CompletedTask } from "../editor/tasks/task-storage";
import { closedMinutesToday, dayTicks, timeLeftToday } from "./time-left";

const at = (hours: number, minutes: number, day = 21) => new Date(2026, 11, day, hours, minutes);

const task = (completedAt: Date): CompletedTask => ({
  id: completedAt.toISOString(),
  content: "Done",
  completedAt: completedAt.toISOString(),
  originalLine: "- [x] Done",
  taskIdentifier: completedAt.toISOString(),
  section: undefined,
});

describe("timeLeftToday", () => {
  test("counts down to midnight", () => {
    expect(timeLeftToday(at(19, 9))).toEqual({ hours: 4, minutes: 51 });
  });

  test("shows a whole hour as no minutes, not sixty", () => {
    expect(timeLeftToday(at(14, 0))).toEqual({ hours: 10, minutes: 0 });
  });

  test("starts the day with all of it left", () => {
    expect(timeLeftToday(at(0, 0))).toEqual({ hours: 24, minutes: 0 });
  });
});

describe("dayTicks", () => {
  test("marks every half hour from 00:00 to 24:00, the hours taller", () => {
    const ticks = dayTicks(0);
    expect(ticks).toHaveLength(49);
    expect(ticks.filter((tick) => tick.isHour)).toHaveLength(25);
  });

  test("keeps the half hour under way as time left", () => {
    const ticks = dayTicks(19 * 60 + 9);
    expect(ticks.find((tick) => tick.minute === 19 * 60)?.isPast).toBe(true);
    expect(ticks.find((tick) => tick.minute === 19 * 60 + 30)?.isPast).toBe(false);
  });
});

describe("closedMinutesToday", () => {
  test("keeps tasks closed today, at the minute they were closed", () => {
    const tasks = [task(at(7, 40)), task(at(14, 5)), task(at(23, 50, 20))];
    expect(closedMinutesToday(tasks, at(19, 9))).toEqual([7 * 60 + 40, 14 * 60 + 5]);
  });

  test("gives tasks closed in the same minute one dot", () => {
    const tasks = [task(at(16, 20)), task(new Date(2026, 11, 21, 16, 20, 40)), task(at(16, 21))];
    expect(closedMinutesToday(tasks, at(19, 9))).toEqual([16 * 60 + 20, 16 * 60 + 21]);
  });
});
