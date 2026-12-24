import { describe, expect, test } from "vitest";
import { clockTime, dayTicks, timeLeftToday } from "./time-left";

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
