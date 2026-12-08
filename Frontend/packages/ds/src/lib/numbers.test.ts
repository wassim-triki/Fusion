import { describe, expect, it } from "vitest";
import { formatNumber } from "./numbers";

describe("numbers", () => {
  it("groups thousands and keeps the fraction asked for", () => {
    expect(formatNumber(1234.567, { maximumFractionDigits: 2 })).toBe("1,234.57");
    expect(formatNumber(1_200_000, { notation: "compact", maximumFractionDigits: 1 })).toBe("1.2m");
  });
});
