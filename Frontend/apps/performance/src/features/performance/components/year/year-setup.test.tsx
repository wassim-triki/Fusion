import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../content-unavailable", () => ({ ContentUnavailable: () => <div>Unavailable</div> }));
vi.mock("@repo/auth", () => ({ PageRefusal: () => <div>Refused</div>, tourStepDone: vi.fn() }));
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
    render(<YearSetupPage />);
    expect(screen.getByRole("heading", { name: "When does FY2028 run?" })).toBeTruthy();
    goTo("Who's in");
    goTo("Launch");
    expect(screen.getByText("41 unfinished goals")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: /Grow repeat business/ }));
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

  it("writes a first year's company goal with its owner and launches with it", async () => {
    m.setup = setup({ lastYearName: null, lastYearPhase: null, companyGoals: [], unfinishedGoals: 0, unfinishedOwners: [] });
    render(<YearSetupPage />);
    goTo("Who's in");
    goTo("Launch");

    fireEvent.click(screen.getByRole("button", { name: "Add a goal" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Company goal 1" }), { target: { value: "Win 12 new public tenders" } });
    expect((screen.getByRole("button", { name: "Hold to launch for 5 people" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("combobox", { name: "Choose an owner" }));
    fireEvent.click(await screen.findByRole("option", { name: /Aicha Bouazizi/ }));
    await hold("Hold to launch for 5 people");

    await waitFor(() => expect(m.launch).toHaveBeenCalled());
    expect(m.save.mock.calls[0]![0].request.plan.newCompanyGoals).toEqual([{ id: null, title: "Win 12 new public tenders", ownerEmployeeId: "a" }]);
  });

  it("renames the year, picks a date on its month and drops the check-in, proposing the review moments a draft lacks", async () => {
    m.setup = setup({ year: { ...setup().year, midYearCheckInOn: null, selfReviewsDueOn: null, calibrationOn: null } });
    render(<YearSetupPage />);
    const name = screen.getByRole("textbox", { name: "The year's name" });
    name.textContent = "FY2028 pilot";
    fireEvent.blur(name);
    expect(screen.getByRole("heading", { name: "When does FY2028 pilot run?" })).toBeTruthy();

    const row = screen.getByText("Goals agreed").parentElement!;
    fireEvent.click(row.querySelector("button[aria-expanded]")!);
    fireEvent.click(await screen.findByRole("button", { name: "Next month" }));
    fireEvent.click(screen.getByRole("button", { name: /^Wed 2 Jun/ }));
    expect(screen.getByRole("heading", { name: "No check-in" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Keep as a draft" }));
    await waitFor(() => expect(m.save).toHaveBeenCalled());
    const sent = m.save.mock.calls[0]![0].request;
    expect(sent.name).toBe("FY2028 pilot");
    expect(sent.planningDeadline).toBe("2027-06-02");
    expect(sent.plan.midYearCheckInOn).toBeNull();
    expect(sent.plan.calibrationOn! > sent.plan.selfReviewsDueOn!).toBe(true);
  }, 15_000);

  it("slides Reviews a week on its lane and moves one step inside it", async () => {
    render(<YearSetupPage />);
    fireEvent.keyDown(screen.getByRole("slider", { name: "Reviews, along the year" }), { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(screen.getByRole("slider", { name: /^Self-reviews/ }), { key: "ArrowRight" });
    fireEvent.click(screen.getByRole("button", { name: "Keep as a draft" }));
    await waitFor(() => expect(m.save).toHaveBeenCalled());
    expect(m.save.mock.calls[0]![0].request.plan).toMatchObject({ reviewOpensOn: "2028-03-08", selfReviewsDueOn: "2028-03-23",
      managerReviewsDueOn: "2028-03-29", calibrationOn: "2028-04-05", resultsOutOn: "2028-04-15" });
  });

  it("waits for last year's results before it can launch", () => {
    m.setup = setup({ launchBlocker: "lastYearRunning" });
    render(<YearSetupPage />);
    goTo("Who's in");
    goTo("Launch");
    expect((screen.getByRole("button", { name: /Hold to launch for/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Opens after FY2027's results")).toBeTruthy();
  });

  it("leaves a team out from its card, one person by name, and launches for the people left", async () => {
    render(<YearSetupPage />);
    goTo("Who's in");
    const find = (name: string) => {
      const field = screen.getByRole("combobox", { name: "Find someone" });
      fireEvent.change(field, { target: { value: name } });
      fireEvent.keyDown(field, { key: "Enter" });
    };
    // Hichem sits in Platform, under Engineering: his card opens the unit, whose card leaves it out (a unit rule).
    find("Hichem");
    fireEvent.click(screen.getByRole("button", { name: "Platform" }));
    fireEvent.click(screen.getByRole("button", { name: "Leave Platform out" }));
    find("Wafa");
    fireEvent.click(screen.getByRole("button", { name: "Leave Wafa out" }));
    expect(screen.getByText("Left out: By name")).toBeTruthy();
    // A manager's card leaves them and everyone under them out with one team rule.
    find("Aicha");
    fireEvent.click(screen.getByRole("button", { name: "Leave Aicha's team out (2)" }));

    goTo("Launch");
    await hold("Hold to launch for 2 people");
    await waitFor(() => expect(m.launch).toHaveBeenCalled());
    expect(m.save.mock.calls[0]![0].request.plan.whoIsIn).toEqual({
      leaveOut: ["unit:plat", "team:a"],
      exceptions: [{ employeeId: "w", in: false, reason: "Left out on the year's setup" }],
    });
  });

  it("is HR's page only", () => {
    m.administers = false;
    render(<YearSetupPage />);
    expect(screen.getByText("Refused")).toBeTruthy();
  });
});
