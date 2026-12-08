import { describe, expect, it } from "vitest";
import { formatDate, formatDateRange, formatRelative } from "./dates";

const now = new Date(2026, 9, 23, 15, 0);

describe("dates", () => {
  it("says the year only outside this year", () => {
    expect(formatDate("2026-10-20", { now })).toBe("20 Oct");
    expect(formatDate("2025-10-20", { now })).toBe("20 Oct 2025");
    expect(formatDate("2026-10-20", { now, year: "always" })).toBe("20 Oct 2026");
  });

  it("says a range's shared year once", () => {
    expect(formatDateRange("2026-10-10", "2026-11-09")).toBe("10 Oct – 9 Nov 2026");
    expect(formatDateRange("2026-10-10", "2027-10-09")).toBe("10 Oct 2026 – 9 Oct 2027");
    expect(formatDateRange("2026-10-10", "2026-11-09", { omitYear: true })).toBe("10 Oct – 9 Nov");
  });

  it("gives recency, then the date", () => {
    expect(formatRelative(new Date(2026, 9, 23, 14, 50), now)).toBe("10 min ago");
    expect(formatRelative("2026-10-22", now)).toBe("Yesterday");
    expect(formatRelative("2026-10-13", now)).toBe("10 days ago");
    expect(formatRelative("2026-08-01", now)).toBe("1 Aug");
  });
});
