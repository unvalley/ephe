import { describe, expect, test } from "vitest";
import type { CompletedTask } from "../editor/tasks/task-storage";
import { closedTime, groupByDay } from "./task-days";

const task = (id: string, closedAt: Date): CompletedTask => ({
  id,
  content: id,
  completedAt: closedAt.toISOString(),
  originalLine: `- [x] ${id}`,
  taskIdentifier: id,
  section: undefined,
});

describe("groupByDay", () => {
  test("names today and yesterday, and dates the days before", () => {
    const tasks = [
      task("b", new Date(2026, 0, 1, 18, 0)),
      task("a", new Date(2026, 0, 1, 9, 0)),
      task("c", new Date(2025, 11, 31, 23, 59)),
      task("d", new Date(2025, 11, 24, 12, 0)),
    ];
    const days = groupByDay(tasks, new Date(2026, 0, 1, 20, 0));
    expect(days.map((day) => [day.label, day.tasks.map(({ id }) => id)])).toEqual([
      ["Today", ["b", "a"]],
      ["Yesterday", ["c"]],
      ["Dec 24, 2025", ["d"]],
    ]);
  });

  test("leaves the year out within the same year", () => {
    const days = groupByDay([task("a", new Date(2026, 11, 21, 9, 0))], new Date(2026, 11, 24));
    expect(days[0].label).toBe("Mon, Dec 21");
  });
});

test("closedTime pads the hour and the minute", () => {
  expect(closedTime(task("a", new Date(2026, 11, 24, 8, 5)))).toBe("08:05");
});
