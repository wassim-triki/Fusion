import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { formatWorkforceDate } from "./workforce-ui";

describe("formatWorkforceDate", () => {
  it("renders a stored date-only value unambiguously, never as US MM/DD", () => {
    // 2021-02-01 is 1 February — must never read as 'Feb 2' or 'January'
    const value = formatWorkforceDate("2021-02-01");
    expect(value).toMatch(/1/);
    expect(value).toMatch(/Feb/i);
    expect(value).toMatch(/2021/);
    expect(value).not.toMatch(/Jan/i);
    // no slash-delimited numeric ambiguity
    expect(value).not.toMatch(/\d{2}\/\d{2}\/\d{4}/);
  });
});

