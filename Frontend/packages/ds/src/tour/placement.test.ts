import { describe, expect, it } from "vitest";
import { placeCard } from "./placement";

const view = { width: 1440, height: 900 };
const card = { width: 336, height: 150 };

describe("placeCard", () => {
  it("sits under the spot, just inside its start edge", () => {
    expect(
      placeCard({ top: 434, left: 314, width: 1076, height: 86 }, card, view)
    ).toEqual({ top: 534, left: 324 });
  });

  it("ends on the spot's end edge when the start would run off the screen", () => {
    expect(
      placeCard({ top: 129, left: 1249, width: 158, height: 37 }, card, view)
    ).toEqual({ top: 180, left: 1071 });
  });

  it("goes over the spot when there's no room under it", () => {
    expect(
      placeCard({ top: 800, left: 314, width: 200, height: 40 }, card, view).top
    ).toBe(800 - 14 - 150);
  });

  it("mirrors in right to left", () => {
    expect(
      placeCard(
        { top: 129, left: 33, width: 158, height: 37 },
        card,
        view,
        true
      )
    ).toEqual({ top: 180, left: 33 });
    expect(
      placeCard(
        { top: 434, left: 50, width: 1076, height: 86 },
        card,
        view,
        true
      ).left
    ).toBe(50 + 1076 - 10 - 336);
  });
});
