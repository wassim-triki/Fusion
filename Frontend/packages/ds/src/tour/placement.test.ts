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

  it("goes over the spot when there's no room under it", () => {
    expect(
      placeCard({ top: 800, left: 314, width: 200, height: 40 }, card, view).top
    ).toBe(800 - 14 - 150);
  });
});
