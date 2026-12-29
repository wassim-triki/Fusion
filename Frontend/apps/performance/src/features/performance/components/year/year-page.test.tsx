import { fireEvent, within, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FusionWorkItem, YearDto, YearGroupDto, YearPersonDto, YearStepDto } from "@repo/api";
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
});
