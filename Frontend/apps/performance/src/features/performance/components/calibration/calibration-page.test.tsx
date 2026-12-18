import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CalibrationCardDto, CalibrationDto } from "@repo/api";
import { CalibrationPage } from "./calibration-page";

const m = vi.hoisted(() => ({ data: null as CalibrationDto | null, decide: vi.fn(), undo: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/reviews/rounds/round-1/calibration" }));
vi.mock("../content-unavailable", () => ({ ContentUnavailable: () => <div>Unavailable</div> }));
vi.mock("../../api/use-workspace", () => ({ useYear: () => ({ data: null }) }));
vi.mock("../year/year-release", () => ({ ReleaseMoment: () => null, useReleaseRun: () => ({ run: null, start: vi.fn() }) }));
vi.mock("../../api/use-calibration", () => ({
  useCalibration: () => ({ data: m.data, isLoading: false, error: null, refetch: vi.fn() }),
  useCalibrationDecisions: () => ({ decide: { mutateAsync: m.decide, isLoading: false }, undo: { mutateAsync: m.undo, isLoading: false } }),
}));

const scale = ["Needs improvement", "Developing", "Effective", "Strong", "Exceptional"].map((label, i) => ({ value: i + 1, label }));
const card = (name: string, overrides: Partial<CalibrationCardDto> = {}): CalibrationCardDto => ({
  reviewId: `r-${name}`, employeeId: name, name, jobTitle: "Data Engineer", reviewerEmployeeId: "omar", reviewerName: "Omar Mansour", rating: 5, selfRating: 4,
  flag: { kind: "goals", grade: 0.46, managerAverage: null, managerReviews: null, everyoneAverage: null, everyoneReviews: null, lastRating: null, lastCycle: null },
  where: { grade: 0.46, managerAverage: 4.2, managerPeople: 6, everyoneAverage: 3.5, everyoneReviews: 96 },
  goals: [{ title: "Data platform move", grade: 0.46, weight: 100 }], competencies: [{ name: "Ownership", rating: 5, selfRating: 4 }],
  summary: "Rim carried the data platform move alone for four months.", selfSummary: null, decision: null, version: 3, ...overrides,
});
const group = (count: number) => ({ count, people: [] });

beforeEach(() => {
  m.decide.mockReset().mockResolvedValue({ reviewId: "r-Rim Mahjoub", rating: 5, decision: null, released: false, version: 4 });
  m.undo.mockReset().mockResolvedValue({});
  m.data = {
    roundId: "round-1", cycleId: "fy27", roundName: "Year-end review", cycleName: "FY2027", scale, bandLowTop: 2, bandMidTop: 3,
    writing: group(4), ready: group(92), toLookAt: group(1), released: 0, canRelease: true,
    spread: scale.map((l, i) => ({ value: l.value, count: 10 + i })), everyoneAverage: 3.5,
    managers: [{ employeeId: "omar", name: "Omar Mansour", team: "Data", people: 6, average: 4.2, levels: [0, 0, 1, 2, 3], toLookAt: 1 }],
    goals: [{ band: "low", levels: [0, 0, 0, 0, 1] }],
    flagged: [
      card("Rim Mahjoub"),
      card("Mouna Trabelsi", { rating: 1, flag: { kind: "moved", grade: null, managerAverage: null, managerReviews: null, everyoneAverage: null, everyoneReviews: null, lastRating: 3, lastCycle: "FY2026" },
        decision: { rating: 2, kept: false, reason: "Hiring slipped twice; a plan is agreed.", at: "2027-03-31T10:00:00Z" }, version: 9 }),
    ],
  };
});

describe("Calibration by exception", () => {
  it("opens the widest gap as a case: why in one sentence, whether the person agrees, the goals and both words, and Keep in one click (D-35, D-70)", async () => {
    render(<CalibrationPage roundId="round-1" />);
    expect(screen.getByText("1 of 2 to look at")).toBeTruthy();
    expect(screen.getByText("Omar rated Rim Exceptional, but Rim's goals came out at 46%.")).toBeTruthy();
    expect(screen.getByText("Rim rated themselves Strong.")).toBeTruthy();
    expect(screen.getByText("Data platform move")).toBeTruthy();
    expect(screen.getByText("Ownership")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Keep Exceptional/ }));
    await waitFor(() => expect(m.decide).toHaveBeenCalledWith({ reviewId: "r-Rim Mahjoub", rating: 5, reason: null, expectedVersion: 3 }));
  });

  it("changing a rating needs a reason the manager reads", async () => {
    render(<CalibrationPage roundId="round-1" />);
    fireEvent.click(screen.getByRole("button", { name: /Change the level/ }));
    fireEvent.click(screen.getByRole("button", { name: "Strong" }));
    const change = screen.getByRole("button", { name: "Change to Strong" });
    expect(change.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Exceptional to Strong. Omar's average goes from 4.2 to 4.0.")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Why the change? Omar reads this"), { target: { value: "Carried the move alone" } });
    fireEvent.click(change);
    await waitFor(() => expect(m.decide).toHaveBeenCalledWith({ reviewId: "r-Rim Mahjoub", rating: 4, reason: "Carried the move alone", expectedVersion: 3 }));
  });
});
