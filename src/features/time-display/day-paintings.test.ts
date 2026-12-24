import { describe, expect, test } from "vitest";
import { DAY_PAINTINGS, paintingAt } from "./day-paintings";

describe("paintingAt", () => {
  test.each([
    [5, "Impression, Sunrise"],
    [9, "Impression, Sunrise"],
    [10, "The Poppy Field near Argenteuil"],
    [15, "The Poppy Field near Argenteuil"],
    [16, "San Giorgio Maggiore at Dusk"],
    [18, "San Giorgio Maggiore at Dusk"],
    [19, "The Starry Night"],
    [23, "The Starry Night"],
  ])("at %i shows %s", (hour, title) => {
    expect(paintingAt(hour).title).toBe(title);
  });

  test("keeps the night's painting through the small hours", () => {
    expect(paintingAt(0)).toBe(paintingAt(23));
    expect(paintingAt(4)).toBe(paintingAt(23));
  });

  test("goes from morning to night", () => {
    const hours = DAY_PAINTINGS.map((painting) => painting.from);
    expect(hours).toEqual(hours.toSorted((a, b) => a - b));
  });
});
