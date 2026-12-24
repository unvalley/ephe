import { describe, expect, test } from "vitest";
import { clockTime, dayTicks, type TickMark, timeLeftToday } from "./time-left";

const at = (hours: number, minutes: number) => new Date(2026, 11, 21, hours, minutes);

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

describe("clockTime", () => {
  test("counts the day in 24 hours, always two digits each", () => {
    expect(clockTime(at(0, 5))).toBe("00:05");
    expect(clockTime(at(7, 20))).toBe("07:20");
    expect(clockTime(at(21, 24))).toBe("21:24");
  });
});

describe("dayTicks", () => {
  test("marks every 20 minutes from 00:00 to 24:00", () => {
    const ticks = dayTicks(0);
    expect(ticks).toHaveLength(73);
    expect(ticks[0].minute).toBe(0);
    expect(ticks[72].minute).toBe(24 * 60);
  });

  test("tells the quarters of the day from the other hours", () => {
    const hoursMarked = (mark: TickMark) =>
      dayTicks(0)
        .filter((tick) => tick.mark === mark)
        .map((tick) => tick.minute / 60);
    expect(hoursMarked("quarter")).toEqual([0, 6, 12, 18, 24]);
    expect(hoursMarked("hour")).toHaveLength(20);
  });

  test("keeps the 20 minutes under way as time left", () => {
    const ticks = dayTicks(19 * 60 + 9);
    expect(ticks.find((tick) => tick.minute === 19 * 60)?.isPast).toBe(true);
    expect(ticks.find((tick) => tick.minute === 19 * 60 + 20)?.isPast).toBe(false);
  });
});
