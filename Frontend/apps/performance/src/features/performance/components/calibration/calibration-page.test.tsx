import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CalibrationCardDto, CalibrationDto } from "@repo/api";
import { toast } from "@repo/ds/toast";
import { CalibrationPage } from "./calibration-page";

const m = vi.hoisted(() => ({ data: null as CalibrationDto | null, decide: vi.fn(), decideAll: vi.fn(), undo: vi.fn() }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/reviews/rounds/round-1/calibration" }));
vi.mock("../content-unavailable", () => ({ ContentUnavailable: () => <div>Unavailable</div> }));
vi.mock("../../api/use-workspace", () => ({ useYear: () => ({ data: null }) }));
vi.mock("../year/year-release", () => ({ ReleaseMoment: () => null, useReleaseRun: () => ({ run: null, start: vi.fn() }) }));
vi.mock("../../api/use-calibration", () => ({
  useCalibration: () => ({ data: m.data, isLoading: false, error: null, refetch: vi.fn() }),
  useCalibrationDecisions: () => ({ decide: { mutateAsync: m.decide, isLoading: false }, decideAll: { mutateAsync: m.decideAll, isLoading: false }, undo: { mutateAsync: m.undo, isLoading: false } }),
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
  it("asks whether the first rating is fair, with both sides under it, and keeps it in one click (D-35, D-193)", async () => {
    render(<CalibrationPage roundId="round-1" />);
    expect(screen.getByText("1 of 2 left to check")).toBeTruthy();
    expect(screen.getByText("Is Exceptional fair for Rim?")).toBeTruthy();
    expect(screen.getByText("Exceptional, but only 46% of the goals reached")).toBeTruthy();
    expect(screen.getByText("Rim chose Strong")).toBeTruthy();
    expect(screen.getByText("Data platform move")).toBeTruthy();
    expect(screen.getByText("Ownership")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Keep Exceptional" }));
    await waitFor(() => expect(m.decide).toHaveBeenCalledWith({ reviewId: "r-Rim Mahjoub", rating: 5, reason: null, expectedVersion: 3 }));
  });

  it("changing a rating needs a reason the manager reads", async () => {
    render(<CalibrationPage roundId="round-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Change it" }));
    fireEvent.click(screen.getByRole("button", { name: "Strong" }));
    const change = screen.getByRole("button", { name: "Change to Strong" });
    expect(change.hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("Why the change? Omar reads this"), { target: { value: "Carried the move alone" } });
    fireEvent.click(change);
    await waitFor(() => expect(m.decide).toHaveBeenCalledWith({ reviewId: "r-Rim Mahjoub", rating: 4, reason: "Carried the move alone", expectedVersion: 3 }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Rim is now Strong; Omar reads why"));
  });

  it("a checked rating shows what was decided against last year, and can be undone", async () => {
    render(<CalibrationPage roundId="round-1" />);
    fireEvent.click(screen.getByRole("button", { name: /^Mouna/ }));
    expect(screen.getByText("Needs improvement to Developing")).toBeTruthy();
    expect(screen.getByText("Hiring slipped twice; a plan is agreed.")).toBeTruthy();
    expect(screen.getByText("FY2026")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next: Rim" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(m.undo).toHaveBeenCalledWith({ reviewId: "r-Mouna Trabelsi", expectedVersion: 9 }));
  });

  it("keeps all of a high-rating manager's reviews in one go", async () => {
    const high = { kind: "ratesHigh" as const, grade: null, managerAverage: 4.2, managerReviews: 6, everyoneAverage: 3.5, everyoneReviews: 96, lastRating: null, lastCycle: null };
    m.decideAll.mockResolvedValue({ saved: 2, error: null });
    m.data = { ...m.data!, flagged: [card("Rim Mahjoub", { flag: high }), card("Sami Gharbi", { flag: high })] };
    render(<CalibrationPage roundId="round-1" />);
    expect(screen.getByText("Omar rates higher than other managers, 4.2 against 3.5 on average")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Keep all 2" }));
    await waitFor(() => expect(m.decideAll.mock.calls[0]![0].map((d: { reviewId: string }) => d.reviewId)).toEqual(["r-Rim Mahjoub", "r-Sami Gharbi"]));
  });
});
