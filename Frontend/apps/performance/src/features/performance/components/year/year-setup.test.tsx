import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { YearSetupDto } from "@repo/api";
import { YearSetupPage } from "./year-setup";

const m = vi.hoisted(() => ({
  setup: null as YearSetupDto | null,
  administers: true,
  save: vi.fn(),
  launch: vi.fn(),
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../content-unavailable", () => ({ ContentUnavailable: () => <div>Unavailable</div> }));
vi.mock("@repo/auth", () => ({
  PageRefusal: () => <div>Refused</div>, tourStepDone: vi.fn(), YEAR_SETUP_TOUR: "performance.year-setup",
}));
vi.mock("@repo/api/query", () => ({
  useCompanyWorkWeek: () => ({ data: { workingDays: [1, 2, 3, 4, 5], country: "TN" } }),
  usePhotos: () => new Map(),
  useTenantSummary: () => ({ data: { name: "Carthage" } }),
}));
vi.mock("date-holidays", () => ({
  // Holidays only for the company's country, so the test proves the country reaches the calendar (B-441).
  default: class {
    constructor(private readonly country: string) {}
    getHolidays(year: number) {
      return this.country === "TN" && year === 2028 ? [{ date: "2028-04-09 00:00:00", name: "Martyrs' Day", type: "public" }] : [];
    }
  },
}));
vi.mock("../../api/use-workspace", () => ({
  useWorkspaceContext: () => ({ data: { selected: null, capabilities: { administers: m.administers } }, isLoading: false, error: null, refetch: vi.fn() }),
}));
vi.mock("../../api/use-performance", () => ({
  useYearSetup: () => ({ data: m.setup, isLoading: false, error: null, refetch: vi.fn() }),
  useSaveYear: () => ({ mutateAsync: m.save, isLoading: false }),
  useLaunchYear: () => ({ mutateAsync: m.launch, isLoading: false }),
}));

function person(employeeId: string, name: string, unitId: string, managerId: string | null, facts: Partial<YearSetupDto["everyone"][number]> = {}): YearSetupDto["everyone"][number] {
  return { employeeId, employeeKey: employeeId, name, photoUrl: null, jobTitle: null, managerId, managerName: null, unitId, unitName: null,
    employmentType: "Full-time", startedOn: "2024-01-01", onLeave: false, leaveUntil: null, problem: null, ...facts };
}

function setup(overrides: Partial<YearSetupDto> = {}): YearSetupDto {
  return {
    draftId: null, draftVersion: 0,
    year: {
      name: "FY2028", startDate: "2027-04-26", endDate: "2028-04-24", planningEndsOn: "2027-05-26", reviewOpensOn: "2028-03-01",
      // Saturday 8 April 2028, the day before Martyrs' Day.
      resultsOutOn: "2028-04-08", midYearCheckInOn: "2027-11-15", selfReviewsDueOn: "2028-03-15", managerReviewsDueOn: "2028-03-22", calibrationOn: "2028-03-29",
      joinersJoin: true, droppedCompanyGoalIds: [],
    },
    lastYearName: "FY2027",
    lastYear: null, lastYearPhase: "ResultsOut", launchBlocker: null,
    peopleCount: 5,
    everyone: [
      person("s", "Sana Gharbi", "del", null),
      person("a", "Aicha Bouazizi", "eng", "s"),
      person("h", "Hichem Ben Romdhane", "plat", "a"),
      person("l", "Lotfi Bouhlel", "del", "s", { employmentType: "Contractor" }),
      person("w", "Wafa Mhenni", "del", "s", { onLeave: true, leaveUntil: "2027-09-01" }),
    ],
    units: [
      { id: "co", name: "Carthage", parentId: null },
      { id: "eng", name: "Engineering", parentId: "co" },
      { id: "plat", name: "Platform", parentId: "eng" },
      { id: "del", name: "Delivery", parentId: "co" },
    ],
    leaveOut: [],
    exceptions: [],
    cannotBeIn: [],
    companyGoals: [
      { id: "c1", title: "Build a resilient, secure cloud platform", ownerEmployeeId: "o", ownerName: "Omar Jaziri" },
      { id: "c2", title: "Grow repeat business with our clients", ownerEmployeeId: "m", ownerName: "Mariam Gharbi" },
    ],
    unfinishedGoals: 41,
    unfinishedOwners: [{ employeeId: "a", name: "Aicha Bouazizi", unitName: "Engineering" }],
    newCompanyGoals: [],
    ...overrides,
  };
}

beforeEach(() => {
  window.history.replaceState(null, "", "/year/setup");
  m.setup = setup();
  m.administers = true;
  m.save.mockReset().mockResolvedValue({ id: "fy28", version: 3 });
  m.launch.mockReset().mockResolvedValue({ cycleId: "fy28", people: 101, companyGoals: 1, carriedGoals: 41, endedCycleId: "fy27" });
  m.push.mockReset();
});

/** No stepper: each step's button names the next one. */
const goTo = (step: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Next: ${step}`) }));
// Launching is a press held for a second; the ring fires the launch by itself.
const hold = async (name: string) => {
  fireEvent.pointerDown(screen.getByRole("button", { name }));
  await act(() => new Promise((done) => setTimeout(done, 1400)));
};

describe("Setting up a year", () => {
  it("launches what was set up, leaving a dropped company goal behind, and lands on the Year", async () => {
    const { container } = render(<YearSetupPage />);
    const spot = () => container.querySelectorAll("[data-tour^='year-setup.']");
    expect(screen.getByRole("heading", { name: "When does FY2028 run?" })).toBeTruthy();
    expect(Array.from(spot(), (element) => element.getAttribute("data-tour"))).toEqual(["year-setup.when.goals", "year-setup.when.check-in", "year-setup.when.reviews"]);
    goTo("Who's in");
    expect(Array.from(spot(), (element) => element.getAttribute("data-tour"))).toEqual([
      "year-setup.who.chart", "year-setup.who.count", "year-setup.who.picked", "year-setup.who.joiners",
    ]);
    goTo("Company goals");
    expect(Array.from(spot(), (element) => element.getAttribute("data-tour"))).toEqual(["year-setup.goals"]);
    expect(screen.getByText("41 unfinished goals")).toBeTruthy();

    fireEvent.click(within(screen.getByText("Grow repeat business with our clients").parentElement!).getByRole("button", { name: "Kept" }));
    goTo("Launch");
    expect(Array.from(spot(), (element) => element.getAttribute("data-tour"))).toEqual(["year-setup.launch"]);
    expect(spot()[0]).toBe(screen.getByRole("button", { name: "Hold to launch for 5 people" }));
    await hold("Hold to launch for 5 people");

    await waitFor(() => expect(m.launch).toHaveBeenCalledWith({ cycleId: "fy28", version: 3 }));
    const sent = m.save.mock.calls[0]![0];
    expect(sent.draftId).toBeNull();
    expect(sent.request.planningDeadline).toBe("2027-05-26");
    expect(sent.request.plan).toMatchObject({ reviewOpensOn: "2028-03-01", resultsOutOn: "2028-04-08", droppedCompanyGoalIds: ["c2"],
      whoIsIn: { leaveOut: [], exceptions: [] } });
    // The moment opens; HR leaves from it.
    fireEvent.click(await screen.findByRole("button", { name: "Open the year" }, { timeout: 2500 }));
    expect(m.push).toHaveBeenCalledWith("/");
  });
});
