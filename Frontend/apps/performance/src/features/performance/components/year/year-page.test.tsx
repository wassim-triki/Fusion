import { fireEvent, within, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi, onTestFinished } from "vitest";
import type { FusionWorkItem, YearDto, YearReviewerDto, YearGroupDto, YearPersonDto, YearStepDto } from "@repo/api";
import { YearPage } from "./year-page";

const m = vi.hoisted(() => ({
  year: null as YearDto | null,
  administers: true,
  work: [] as FusionWorkItem[],
  nudge: vi.fn(),
  nudgeManagers: vi.fn(),
  move: vi.fn(),
  settle: vi.fn(),
  refetch: vi.fn(),
  plan: null as unknown,
  praise: [] as unknown[],
  search: "",
  release: vi.fn(), exportResults: vi.fn(), rounds: [] as { id: string; state: string }[],
  useCarried: vi.fn(),
  people: [] as YearPersonDto[],
  asked: null as string[] | null,
  cycles: [] as { id: string; name: string; state: string; startDate: string; endDate: string }[],
  push: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(m.search), useRouter: () => ({ push: m.push, replace: m.replace }), usePathname: () => "/" }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../content-unavailable", () => ({ ContentUnavailable: () => <div>Unavailable</div> }));
vi.mock("@repo/api/query", () => ({ useFusionWork: () => ({ items: m.work }), useTenantSummary: () => ({ data: { name: "Carthage" } }), useCompanyValues: () => ({ data: [] }), useApiQueryClient: () => ({ invalidateQueries: vi.fn() }), usePhotos: () => new Map() }));
vi.mock("../../api/use-performance", () => ({
  useMyPlan: () => ({ isLoading: false, data: { participatesInCycle: true, hasPlan: true, preview: null, plan: m.plan } }),
  useApis: () => ({ performance: { finalizeReviewRound: m.release, exportReviewRoundResults: m.exportResults } }),
}));
vi.mock("../../api/use-reviews", () => ({ useReviewRound: () => ({ data: null }), useReviewRounds: () => ({ data: m.rounds }), useEligibleReviewers: () => ({ data: [], isLoading: false }) }));
vi.mock("../../api/use-conversations", () => ({ usePraisePage: () => ({ data: { items: m.praise, next: null } }) }));
vi.mock("../../api/use-workspace", () => ({
  useWorkspaceContext: () => ({
    data: { selected: { id: "fy27", name: "FY2027", state: "Active" }, cycles: m.cycles, capabilities: { administers: m.administers } },
    isLoading: false, error: null, refetch: vi.fn(),
  }),
  useYear: () => ({ data: m.year, isLoading: false, error: null, refetch: m.refetch }),
  useYearCommands: () => ({
    move: { mutateAsync: m.move, isLoading: false }, nudge: { mutateAsync: m.nudge, isLoading: false }, nudgeManagers: { mutateAsync: m.nudgeManagers, isLoading: false },
    useCarriedGoals: { mutateAsync: m.useCarried, isLoading: false }, settleReviewer: { mutateAsync: m.settle, isLoading: false },
  }),
  useYearPeople: (_cycle: string, standings: string[] | null) => {
    m.asked = standings;
    return { data: standings ? m.people : undefined, isLoading: false, error: null, refetch: vi.fn() };
  },
}));

const reviewCounts = { selfIn: 99, peersAsked: 297, peersAnswered: 290, peersDeclined: 2, flagged: 5, calibrationOn: "2027-04-05", peer: null };
const reviewer = (name: string, people: number, written: number, late: number): YearReviewerDto => ({
  employeeId: name, name, unitName: `${name}'s team`, people, written, toWrite: people - written, waitingOnSelf: 0, onPace: late === 0, late,
  writtenPeople: [], waitingPeople: [], toWritePeople: Array.from({ length: people - written }, (_, i) => person(`${name} report ${i}`, "withManager")),
});
const person = (name: string, standing: YearGroupDto["standing"], more: Partial<YearPersonDto> = {}): YearPersonDto => ({
  employeeId: name, name, unitName: "Engineering", standing, since: null, employeeKey: null, reviewId: null, managerName: null,
  goalState: null, goalTitle: null, moreGoals: 0, ...more,
});
const group = (standing: YearGroupDto["standing"], names: string[], count = names.length): YearGroupDto =>
  ({ standing, count, people: names.map((name) => person(name, standing)) });
const step = (phase: YearStepDto["phase"], start: string, end: string, state: YearStepDto["state"], groups: YearGroupDto[] = []): YearStepDto =>
  ({ phase, start, end, estimated: phase !== "Planning", state, count: groups.reduce((n, g) => n + g.count, 0), groups });

function year(overrides: Partial<Omit<YearDto, "execution">> & { planning?: YearGroupDto[]; execution?: YearGroupDto[]; asks?: YearDto["execution"] } = {}): YearDto {
  const { planning = [], execution = [], asks = null, ...rest } = overrides;
  return {
    cycleId: "fy27", name: "FY2027", startDate: "2026-04-25", endDate: "2027-04-24", today: "2026-05-07", state: "Active",
    phase: "Planning", planningClosedOn: null, scope: "Company", total: 99,
    steps: [
      step("Planning", "2026-04-25", "2026-05-25", "Current", planning),
      step("Execution", "2026-05-26", "2027-03-25", "Ahead", execution),
      step("Review", "2027-03-26", "2027-04-17", "Ahead"),
      step("ResultsOut", "2027-04-18", "2027-04-24", "Ahead"),
    ],
    nextMove: {
      from: "Planning", to: "Execution", kind: "closePlanning", canMove: true, blocker: null, roundId: null,
      planningDeadline: "2026-05-07", affected: 57, people: [person("Mehdi Kacem", "drafting")], opensOn: null, opens: null, release: null,
    },
    me: null, version: 4, review: null, companyGoals: null, execution: asks, ...rest,
  };
}

beforeEach(() => {
  m.rounds = [];
  m.administers = true;
  m.work = [];
  m.nudge.mockReset().mockResolvedValue({ nudged: 36, skipped: [] });
  m.move.mockReset().mockResolvedValue({});
  m.refetch.mockReset().mockResolvedValue({});
  m.search = "";
  m.release.mockReset();
  m.useCarried.mockReset().mockResolvedValue(3);
  m.people = [];
  m.asked = null;
  m.cycles = [];
  m.push.mockReset();
  m.replace.mockReset();
});

describe("The Year page", () => {
  it("the next step is a headline with the count, the plans as one line under it, not repeated as columns", () => {
    m.year = year({ planning: [group("notStarted", ["Amira Khelifi", "Mariam Gharbi"], 99)] });
    render(<YearPage />);
    expect(screen.getByRole("heading", { name: "FY2027" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "99 people haven't put a plan forward" })).toBeTruthy();
    expect(screen.getByText("Plans due Mon 25 May, in 18 days")).toBeTruthy();
    expect(screen.getByText("0 of 99 plans are approved")).toBeTruthy();
    expect(screen.queryByText("plans not sent yet")).toBeNull();
  });

  it("before plans, the administrator sets the company's goals: last year's as they are, or new ones (B-405)", async () => {
    const carried = ["Build a resilient cloud platform", "Grow recurring revenue", "Make Carthage a place to grow"]
      .map((title, i) => ({ id: `c${i}`, title, measure: "From 20% to 85%", version: 2, teams: 0 }));
    m.year = year({ planning: [group("notStarted", ["Amira Khelifi"], 99)], companyGoals: { published: 0, fromYear: "FY2026", carried, goals: [], teamsWithoutGoal: [], teamGoalsDueOn: null } });
    render(<YearPage />);
    expect(screen.getByRole("heading", { name: "Set the company's goals" })).toBeTruthy();
    expect(screen.getByText("From FY2026")).toBeTruthy();
    expect(screen.getByText("Grow recurring revenue")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Write new ones" }).getAttribute("href")).toBe("/goals?tab=company");
    fireEvent.click(screen.getByRole("button", { name: "Use these three" }));
    await waitFor(() => expect(m.useCarried).toHaveBeenCalledWith(carried));
  });

  it("HR nudges everyone still to put a plan forward, by standing, and the button says it's done", async () => {
    m.year = year({ planning: [group("notStarted", ["Elyes Jaziri"], 14), group("drafting", ["Rim Mahjoub"], 22), group("submitted", ["Aicha Bouazizi"], 21)], execution: [group("updated", ["Fares Lachheb"], 42)] });
    render(<YearPage />);
    expect(screen.getByRole("heading", { name: "36 people haven't put a plan forward" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nudge the 36" }));
    await waitFor(() => expect(m.nudge).toHaveBeenCalledWith({ standings: ["notStarted", "drafting", "returned"] }));
    expect(await screen.findByRole("button", { name: "Nudged today" })).toBeTruthy();
    // The managers with plans waiting are nudged from their own column.
    fireEvent.click(screen.getByRole("button", { name: "Nudge the managers" }));
    await waitFor(() => expect(m.nudge).toHaveBeenCalledWith({ standings: ["submitted"] }));
  });

  it("moves the year on from a preview in place, with who it changes for (D-58)", async () => {
    m.year = year({ planning: [group("drafting", ["Mehdi Kacem"], 57)], execution: [group("updated", ["Fares Lachheb"], 42)] });
    render(<YearPage />);
    fireEvent.click(screen.getByRole("button", { name: "Move to Execution" }));
    expect(await screen.findByText("Move to Execution today")).toBeTruthy();
    expect(screen.getByText("Still writing or with a manager")).toBeTruthy();
    expect(screen.getByText("Locked; changes go through the manager")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Move to Execution" }).at(-1)!);
    await waitFor(() => expect(m.move).toHaveBeenCalledWith({ expectedVersion: 4, to: "Execution" }));
  });

  it("someone who doesn't run the year is sent to Goals: the Year page is HR's (D-159)", async () => {
    m.administers = false;
    m.year = year({ scope: "You", total: 1, nextMove: null, planning: [group("submitted", ["Aicha Bouazizi"])] });
    render(<YearPage />);
    await waitFor(() => expect(m.replace).toHaveBeenCalledWith("/goals"));
    expect(screen.queryByText("Waiting on Mariam")).toBeNull();
  });

  it("while goals run, the asks each have their nudge, with the goals by state and the company's goals against the pace (D-181)", async () => {
    m.nudgeManagers.mockResolvedValue({ nudged: 2, skipped: [] });
    m.year = year({
      phase: "Execution", today: "2026-06-20", nextMove: null,
      execution: [group("lastMonth", ["Fares Lachheb"], 41)],
      asks: { goals: { onTrack: 392, atRisk: 118, offTrack: 47, noUpdate: 55 }, managersWithoutOneOnOne: [{ employeeId: "m1", name: "Amine Jlassi", people: 3 }, { employeeId: "m2", name: "Slim Gharbi", people: 1 }] },
      companyGoals: { published: 1, fromYear: null, carried: [], teamsWithoutGoal: [], teamGoalsDueOn: null,
        goals: [{ id: "c1", title: "Cut production incidents by 40%", measure: "", version: 1, ownerName: "Karim Zouari", ownerEmployeeId: "k", teams: 5, progress: 61, pace: 52 }] },
    });
    render(<YearPage />);
    expect(screen.getByText("392 of 612 goals are on track")).toBeTruthy();
    expect(screen.getByText("61% now, 52% on pace")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nudge the managers" }));
    await waitFor(() => expect(m.nudgeManagers).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Nudge the 41" }));
    await waitFor(() => expect(m.nudge).toHaveBeenCalledWith({ standings: ["lastMonth", "earlier", "never"] }));
  });

  it("a round coming up opens by itself on its day, with what opens; opening it today is confirmed in place, and someone who changed manager is settled first (D-74, B-760)", async () => {
    m.move.mockResolvedValue(undefined);
    m.settle.mockResolvedValue({ settled: 1, opened: 0 });
    m.year = year({
      phase: "Execution", today: "2027-02-22",
      reviewersToSettle: { roundId: "round-1", people: 1, cases: [{ kind: "changedManager", recordedAddsView: true,
        people: [{ participantId: "p1", employeeId: "e1", name: "Oussama Gharbi" }],
        recorded: { employeeId: "karim", name: "Karim Belhadj" }, suggested: { employeeId: "thomas", name: "Thomas Lefevre" } }] },
      nextMove: {
        from: "Execution", to: "Review", kind: "launchRound", canMove: true, blocker: null, roundId: "round-1", planningDeadline: null,
        affected: 99, people: [], opensOn: "2027-03-01",
        opens: { people: 99, peopleFaces: ["Aicha Bouazizi"], peers: 297, managers: 14, managerFaces: ["Mariam Gharbi"], goals: 297,
          selfReview: true, peerInput: true, selfDue: "2027-03-15", managerDue: "2027-03-29", calibrationOn: "2027-04-05" },
        release: null,
      },
    });
    render(<YearPage />);
    expect(screen.getByText("Next for Carthage")).toBeTruthy();
    expect(screen.getByRole("heading", { name: /^Reviews open Mon 1 Mar/ })).toBeTruthy();
    expect(screen.getByText("In 7 days")).toBeTruthy();
    expect(screen.getByText("297")).toBeTruthy();
    expect(screen.getByText("Managers write")).toBeTruthy();
    // The header's own move button gives way to the card.
    expect(screen.queryByRole("button", { name: /Open the review round|Launch/ })).toBeNull();
    expect(screen.getByText("Who reviews Oussama Gharbi?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Thomas reviews/ }));
    await waitFor(() => expect(m.settle).toHaveBeenCalledWith({ roundId: "round-1", participantIds: ["p1"], reviewerEmployeeId: "thomas" }));
    fireEvent.click(screen.getByRole("button", { name: "Open reviews today" }));
    expect(m.move).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open reviews" }));
    await waitFor(() => expect(m.move).toHaveBeenCalledWith({ expectedVersion: 4, to: "Review" }));
  });

  it("while reviews are written, the round shows where it stands and the managers furthest behind, each with a nudge (D-183)", async () => {
    m.year = year({
      phase: "Review", today: "2027-03-20", nextMove: null,
      review: { roundId: "round-1", openedOn: "2027-03-01", selfDue: "2027-03-15", managerDue: "2027-03-29", reviewed: 60, total: 99,
        reviewers: [reviewer("Amine Trabelsi", 14, 5, 4), reviewer("Walid Jebri", 12, 12, 0), reviewer("Karim Belhadj", 9, 3, 0)], toLookAt: 2, toLookAtFaces: [], ...reviewCounts, selfIn: 90 },
    });
    render(<YearPage />);
    expect(screen.getByRole("heading", { name: "39 reviews still with 2 managers" })).toBeTruthy();
    expect(screen.getByText("9 not in, 5 days late")).toBeTruthy();
    expect(screen.getByText("Calibration on Mon 5 Apr 2027")).toBeTruthy();
    expect(screen.queryByText("Walid Jebri")).toBeNull();
    expect(screen.getByText("5 of 14 written")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Nudge" })[0]!);
    await waitFor(() => expect(m.nudge).toHaveBeenCalledWith({ employeeIds: expect.arrayContaining(["Amine Trabelsi report 0"]) }));
    expect(await screen.findByRole("button", { name: "Nudged" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nudge them" }));
    await waitFor(() => expect(m.nudge).toHaveBeenCalledTimes(2));
  });

  it("the morning the round opens it says who was told and what each kind of person sees (D-183)", async () => {
    m.rounds = [{ id: "round-1", state: "Active" }];
    m.exportResults.mockResolvedValue(new Blob(["Name"]));
    // The test browser would follow the download link and leave the page.
    const save = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    onTestFinished(() => save.mockRestore());
    m.year = year({
      phase: "Review", today: "2027-03-01", nextMove: null,
      review: { roundId: "round-1", openedOn: "2027-03-01", selfDue: "2027-03-15", managerDue: "2027-03-29", reviewed: 0, total: 99,
        reviewers: [{ ...reviewer("Karim Belhadj", 9, 0, 0), waitingPeople: [person("Yasmine Haddad", "selfReview")], toWritePeople: [], waitingOnSelf: 9 }], toLookAt: 0, toLookAtFaces: [],
        ...reviewCounts, selfIn: 0, peersAnswered: 0, peersDeclined: 0, flagged: 0, peer: { employeeId: "m", name: "Mariem Ayari", people: ["Ines", "Omar", "Yasmine"] } },
    });
    render(<YearPage />);
    expect(screen.getByRole("heading", { name: "Reviews are open for 99 people" })).toBeTruthy();
    expect(screen.getByText("Everyone was told this morning")).toBeTruthy();
    expect(screen.getByText("Yasmine Haddad, taking part")).toBeTruthy();
    expect(screen.getByText("Karim Belhadj, a manager")).toBeTruthy();
    expect(screen.getByText("Mariem Ayari, asked as a peer")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Export results" }));
    await waitFor(() => expect(m.exportResults).toHaveBeenCalledWith("round-1"));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });

  it("opens the final results of closed reviews, and the setup of ones still to open (B-838)", () => {
    m.rounds = [{ id: "round-1", state: "Closed" }];
    m.year = year({ phase: "ResultsOut" });
    const { unmount } = render(<YearPage />);
    expect(screen.getByRole("link", { name: "Final results" }).getAttribute("href")).toContain("/reviews/rounds/round-1");
    unmount();
    m.rounds = [{ id: "round-2", state: "Draft" }];
    m.year = year({ phase: "Execution" });
    render(<YearPage />);
    expect(screen.getByRole("link", { name: "Set up reviews" }).getAttribute("href")).toContain("/reviews/rounds/round-2");
  });

  it("releases what is ready as its own moment, held to confirm, in batches with a live count (D-72, B-433)", async () => {
    const ids = Array.from({ length: 10 }, (_, i) => `r${i}`);
    m.release.mockImplementation(async (_round: string, version: number, batch: string[]) =>
      ({ reviewRoundId: "round-1", finalized: batch.map((reviewId) => ({ reviewId })), skipped: [], state: "Active", version: version + 1 }));
    m.year = year({
      phase: "Review", today: "2027-04-02",
      nextMove: {
        from: "Review", to: "ResultsOut", kind: "release", canMove: true, blocker: null, roundId: "round-1", planningDeadline: null, affected: 10, people: [], opensOn: null, opens: null,
        release: { asRated: 9, asRatedFaces: [person("Salah Ben Hassine", "reviewed")], toLookAt: 0, stillWriting: 4, stillWritingFaces: [], reviewIds: ids, roundVersion: 7,
          spread: [{ value: 3, label: "Effective", count: 7 }, { value: 4, label: "Strong", count: 3 }], examplePerson: null, exampleManager: null,
          lookedAt: [{ employeeId: "mouna", name: "Mouna Trabelsi", from: "Developing", to: "Effective", kept: false }] },
      },
      review: { roundId: "round-1", openedOn: "2027-03-01", selfDue: "2027-03-15", managerDue: "2027-03-29", reviewed: 95, total: 99, reviewers: [], toLookAt: 0, toLookAtFaces: [], ...reviewCounts },
    });
    render(<YearPage />);
    expect(screen.getByRole("heading", { name: "10 people can get their year" })).toBeTruthy();
    expect(screen.getByText("Each told when it goes out")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Release 10 results" }));
    expect(await screen.findByRole("heading", { name: "10 results go out today" })).toBeTruthy();
    expect(screen.getByText("0 kept, 1 changed with a reason")).toBeTruthy();
    expect(screen.getByText("Out when their manager submits")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Not now" })).toBeTruthy();
    const hold = screen.getByRole("button", { name: "Hold to release 10 results" });
    // Letting go early releases nothing.
    fireEvent.pointerDown(hold);
    fireEvent.pointerUp(hold);
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(m.release).not.toHaveBeenCalled();
    fireEvent.pointerDown(hold);
    await waitFor(() => expect(m.release).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(m.release).toHaveBeenNthCalledWith(1, "round-1", 7, ids.slice(0, 8));
    expect(m.release).toHaveBeenNthCalledWith(2, "round-1", 8, ids.slice(8));
    expect(await screen.findByRole("heading", { name: "10 results are out; the year is closed" })).toBeTruthy();
    // The moment after, as after the launch: a pop-up with where to see how it ended.
    expect(within(await screen.findByRole("dialog")).getByRole("link", { name: /See the results/ })).toBeTruthy();
    expect(m.move).not.toHaveBeenCalled();
  }, 10_000);

  it("offers the rest of a release that stopped midway, even once the year has ended, and counts all that are out (B-869)", async () => {
    m.release.mockImplementation(async (_round: string, version: number, batch: string[]) =>
      ({ reviewRoundId: "round-1", finalized: batch.map((reviewId) => ({ reviewId })), skipped: [], state: "Closed", version: version + 1 }));
    m.year = year({
      phase: "ResultsOut", today: "2027-04-26",
      steps: [
        step("Planning", "2026-04-25", "2026-05-25", "Done"),
        step("Execution", "2026-05-26", "2027-03-25", "Done"),
        step("Review", "2027-03-26", "2027-04-17", "Done", [group("reviewed", ["Salah Ben Hassine"], 2)]),
        step("ResultsOut", "2027-04-18", "2027-04-24", "Current", [group("released", ["Rim Jaziri"], 7), group("acknowledged", ["Omar Haddad"], 1)]),
      ],
      nextMove: {
        from: "ResultsOut", to: "ResultsOut", kind: "release", canMove: true, blocker: null, roundId: "round-1", planningDeadline: null, affected: 2, people: [], opensOn: null, opens: null,
        release: { asRated: 2, asRatedFaces: [person("Salah Ben Hassine", "reviewed")], toLookAt: 0, stillWriting: 0, stillWritingFaces: [], reviewIds: ["r8", "r9"], roundVersion: 8,
          spread: [], examplePerson: null, exampleManager: null, lookedAt: [] },
      },
    });
    render(<YearPage />);
    expect(screen.getByRole("heading", { name: "2 results are still waiting" })).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Hold to release 2 results" }));
    await waitFor(() => expect(m.release).toHaveBeenCalledWith("round-1", 8, ["r8", "r9"]), { timeout: 3000 });
    expect(await screen.findByRole("heading", { name: "10 results are out; the year is closed" })).toBeTruthy();
    expect(await screen.findByRole("dialog")).toBeTruthy();
  }, 10_000);
});
