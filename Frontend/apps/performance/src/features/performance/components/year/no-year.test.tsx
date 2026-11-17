// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NoYear } from "./no-year";

const m = vi.hoisted(() => ({
  running: null as string | null,
  start: vi.fn(),
  done: vi.fn(),
  asked: [] as boolean[],
}));
vi.mock("@repo/auth", async (original) => ({
  ...(await original<object>()),
  useTourBoard: () => ({ offer: null, running: m.running }),
  startTour: m.start,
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
  m.start.mockReset();
  m.done.mockReset();
  m.asked = [];
});
afterEach(cleanup);

it("draws the year it would be as three stops with their months, Set up the year beside Show me how", () => {
  render(<NoYear draftName={null} administers />);

  expect(
    screen.getByRole("heading", { level: 1, name: "No year yet" })
  ).toBeTruthy();
  expect(screen.getByText(/^FY2027 · .*2026 – .*2027$/)).toBeTruthy();
  const stops = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(stops).toEqual([
    "GoalsEveryone writes a planDecember",
    "Check-insHalfway, with their managerJune",
    "ReviewsHow the year wentNovember",
  ]);
  expect(
    screen.getByRole("link", { name: "Set up the year" }).getAttribute("href")
  ).toBe("/year/setup");

  fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
  expect(m.start).toHaveBeenCalledWith("performance.year");
});

it("while Show me how runs, Set up the year carries the tour on to the year's setup and says its step is done", () => {
  m.running = "performance.year";
  render(<NoYear draftName={null} administers />);

  const setUp = screen.getByRole("link", { name: "Set up the year" });
  expect(setUp.getAttribute("href")).toBe(
    "/year/setup?tour=performance.year-setup"
  );
  fireEvent.click(setUp);
  expect(m.done).toHaveBeenCalledWith("year.set-up");
});

it("someone who can't set it up reads why, sees the stops without dates, and has nothing to press", () => {
  render(<NoYear draftName={null} administers={false} />);

  expect(m.asked.every((enabled) => !enabled)).toBe(true);
  expect(
    screen.getByText("Your company hasn't started its performance year yet.")
  ).toBeTruthy();
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
});

it("a draft says it's being set up and continues it", () => {
  render(<NoYear draftName="FY2027" administers />);

  expect(
    screen.getByRole("heading", { level: 1, name: "FY2027 is being set up" })
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: "Continue setup" })).toBeTruthy();
});
