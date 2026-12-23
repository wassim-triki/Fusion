import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NoYear } from "./no-year";

const m = vi.hoisted(() => ({
  running: null as string | null,
  done: vi.fn(),
  asked: [] as boolean[],
}));
vi.mock("@repo/auth", async (original) => ({
  ...(await original<object>()),
  useTourBoard: () => ({ offer: null, running: m.running }),
  tourStepDone: m.done,
}));
vi.mock("../../api/use-performance", () => ({
  useYearSetup: ({ enabled }: { enabled: boolean }) => {
    m.asked.push(enabled);
    return {
      data: enabled
        ? {
            year: {
              name: "FY2027",
              startDate: "2026-12-01",
              endDate: "2027-11-30",
              midYearCheckInOn: "2027-06-01",
              reviewOpensOn: "2027-11-01",
            },
          }
        : undefined,
    };
  },
}));

beforeEach(() => {
  m.running = null;
  m.done.mockReset();
  m.asked = [];
});
afterEach(cleanup);

it("draws the year it would be as its dial, with each stop's month, and Set up the year", () => {
  render(<NoYear draftName={null} administers />);

  expect(
    screen.getByRole("heading", { level: 1, name: "No year yet" })
  ).toBeTruthy();
  expect(
    screen.getByRole("img", {
      name: "FY2027, Goals December, Check-ins June, Reviews November",
    })
  ).toBeTruthy();
  expect(screen.getByText(/^1 Dec 2026 – 30 Nov 2027$/)).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Set up the year" }).getAttribute("href")
  ).toBe("/year/setup");
});

it("someone who can't set it up reads why, sees the stops without dates, and has nothing to press", () => {
  render(<NoYear draftName={null} administers={false} />);

  expect(m.asked.every((enabled) => !enabled)).toBe(true);
  expect(
    screen.getByText("Your company hasn't started its performance year yet.")
  ).toBeTruthy();
  expect(
    screen.getByRole("img", { name: "Goals, Check-ins, Reviews" })
  ).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});

it("hands the Year tour over to the setup tour", () => {
  m.running = "performance.year";
  render(<NoYear draftName={null} administers />);

  expect(screen.getByRole("link", { name: "Set up the year" }).getAttribute("href")).toBe(
    "/year/setup?tour=performance.year-setup"
  );
});
