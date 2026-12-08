import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useFormat } from "./use-format";

const now = new Date(2026, 9, 25, 12, 0);

describe("useFormat", () => {
  it("formats in English by default", () => {
    const { result } = renderHook(() => useFormat());
    expect(result.current.date("2026-10-20", { weekday: true, now })).toBe("Tue 20 Oct");
    expect(result.current.count(1234)).toBe("1,234");
    expect(result.current.relative(new Date(2026, 9, 25, 11, 48), now)).toBe("12 min ago");
  });
});
