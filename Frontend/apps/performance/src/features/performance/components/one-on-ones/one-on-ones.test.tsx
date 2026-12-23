import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OneOnOneMeetingDto, OneOnOneRowDto, OneOnOneSeriesDto, OneOnOnesDto } from "@repo/api";
import { OneOnOnesWorkspace } from "./one-on-ones-workspace";
import { SeriesRecord } from "./series-record";

const command = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isLoading: false, error: null });
const state = vi.hoisted(() => ({
  list: null as unknown,
  people: [] as unknown[],
  series: null as unknown,
  start: null as unknown,
  startMutate: null as unknown as ReturnType<typeof vi.fn>,
  owedDone: null as unknown as { mutate: ReturnType<typeof vi.fn>; mutateAsync: ReturnType<typeof vi.fn>; isLoading: boolean },
  commands: {} as Record<string, { mutate: ReturnType<typeof vi.fn>; mutateAsync: ReturnType<typeof vi.fn>; isLoading: boolean }>,
}));
vi.mock("../../api/use-conversations", () => ({
  useOneOnOnes: () => ({ data: state.list, isLoading: false, error: null, refetch: vi.fn() }),
  useOneOnOne: () => ({ data: state.series, isLoading: false, error: null, refetch: vi.fn() }),
  useOneOnOneStart: () => ({ data: state.start, isLoading: false, error: null }),
  useOneOnOneCommands: () => state.commands,
  useSetOwedActionDone: () => state.owedDone,
  useStartOneOnOne: () => ({ mutateAsync: state.startMutate, isLoading: false, error: null }),
  useCalendarFeed: () => ({ data: { on: false, since: null, url: null }, isLoading: false, error: null }),
  useCalendarFeedCommands: () => ({ create: command(), revoke: command() }),
}));
vi.mock("../objective-record/use-objective-record", () => ({ useObjectiveRecord: () => ({ open: vi.fn() }) }));
vi.mock("../../api/use-performance", () => ({
  useObjectiveProgress: () => ({ data: undefined, isLoading: false, error: null }),
  useCurrentCycle: () => ({ data: { cycle: { id: "c1" } }, isLoading: false, error: null }),
  useTeamYear: () => ({ data: { people: state.people }, isLoading: false, error: null }),
}));
vi.mock("@repo/auth", () => ({ useAuth: () => ({ user: { employeeId: "nour", fullName: "Nour Trabelsi" } }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/one-on-ones/s1",
}));

const nour = { employeeId: "nour", displayName: "Nour Trabelsi", jobTitle: "Engineer" };
const karim = { employeeId: "karim", displayName: "Karim Haddad", jobTitle: "Engineering manager" };
const soon = new Date(Date.now() + 2 * 3_600_000).toISOString();
const later = new Date(Date.now() + 9 * 86_400_000).toISOString();

function row(overrides: Partial<OneOnOneRowDto> = {}): OneOnOneRowDto {
  return { seriesId: "s1", with: nour, cadence: "Weekly", nextMeetingAt: later, openActions: 0, overdueActions: 0,
    ended: false, endedAt: null, nextMeetingId: "m1", agendaCount: 0, topics: [], lastMetAt: null, recent: [], ...overrides };
}

function list(overrides: Partial<OneOnOnesDto> = {}): OneOnOnesDto {
  return { withManager: null, startWithManager: null, reports: [], startWithReports: [], ended: [], defaultCadence: "EveryTwoWeeks",
    lineAvailable: true, myActions: [], ...overrides };
}

function meeting(overrides: Partial<OneOnOneMeetingDto> = {}): OneOnOneMeetingDto {
  return { id: "m1", version: 2, scheduledAt: "2030-01-08T10:00:00Z", state: "Upcoming", completedAt: null, agenda: [],
    privateNote: { text: "", revision: 0 }, notesWritable: true, actions: [], suggestions: [], ...overrides };
}

function series(overrides: Partial<OneOnOneSeriesDto> = {}): OneOnOneSeriesDto {
  return { id: "s1", version: 1, manager: karim, report: nour, viewerRole: "Manager", cadence: "Weekly", startedAt: "2029-12-01T10:00:00Z",
    startedByEmployeeId: "karim", ended: false, endedAt: null, endReason: null, upcoming: meeting(), past: [], openActions: 0,
    overdueActions: 0, can: { write: true }, first: false, carriesTo: "2030-01-15T10:00:00Z",
    context: { goals: [], planApproved: false, planDue: null, latestPraise: null, joinedOn: null, unit: null }, ...overrides };
}

beforeEach(() => {
  state.people = [];
  state.series = series();
  state.start = { with: karim, defaultCadence: "EveryTwoWeeks", suggestions: [] };
  state.startMutate = vi.fn(async () => ({ id: "s9" }));
  state.owedDone = command();
  state.commands = Object.fromEntries(
    ["changeCadence", "reschedule", "addAgendaItem", "removeAgendaItem", "setAgendaNote", "setPrivateNotes",
      "addAction", "setActionDone"].map((name) => [name, command()]),
  );
});

describe("1:1s workspace", () => {
  it("leads with the next conversation, then the team's rhythm, and offers to start the rest", () => {
    state.list = list({
      withManager: row({ seriesId: "s3", with: karim, nextMeetingAt: later }),
      reports: [
        row({ seriesId: "s1", with: nour, nextMeetingAt: soon, openActions: 2, overdueActions: 1 }),
        row({ seriesId: "s2", with: { employeeId: "sami", displayName: "Sami Kefi", jobTitle: null } }),
      ],
      startWithReports: [{ with: { employeeId: "rim", displayName: "Rim Mahjoub", jobTitle: null } }],
    });
    render(<OneOnOnesWorkspace />);
    const next = screen.getByRole("heading", { name: /^Nour\b.*in 2 hours/, level: 2 }).closest("section")!;
    expect(within(next).getByRole("link", { name: /Open 1:1/ }).getAttribute("href")).toBe("/one-on-ones/s1");
    expect(screen.getAllByRole("link").some((link) => link.getAttribute("href") === "/one-on-ones/s2")).toBe(true);
    expect(screen.getByText(/1 overdue/)).toBeTruthy();
    const rim = screen.getByText("Rim Mahjoub").closest("li")!;
    fireEvent.click(within(rim).getByRole("button", { name: "Start 1:1s" }));
    expect(screen.getByRole("dialog").textContent).toContain("1:1s with Rim Mahjoub");
  });

  it("leads with the person whose goal is in trouble, not the next one by date", () => {
    state.people = [{ employeeId: "sami", lastUpdateAt: "2030-01-02T10:00:00Z", goals: [{ status: "AtRisk" }] }];
    state.series = series({ context: { goals: [{ id: "o1", cycleId: "c1", title: "Vendor API rollout", status: "AtRisk", percent: 42, pace: 52,
      lastNote: "Blocked on the vendor sandbox.", lastNoteAt: "2030-01-02T10:00:00Z", startDate: "2030-01-01", endDate: "2030-12-31" }],
      planApproved: true, planDue: null, latestPraise: null, joinedOn: null, unit: null } });
    state.list = list({ reports: [
      row({ seriesId: "s1", with: nour, nextMeetingAt: soon }),
      row({ seriesId: "s2", with: { employeeId: "sami", displayName: "Sami Kefi", jobTitle: null } }),
    ] });
    render(<OneOnOnesWorkspace />);
    const first = screen.getByRole("heading", { name: "Talk to Sami first", level: 2 }).closest("section")!;
    expect(within(first).getByRole("link", { name: /Open 1:1/ }).getAttribute("href")).toBe("/one-on-ones/s2");
    expect(within(first).getByText("Vendor API rollout")).toBeTruthy();
    expect(within(first).getByText("Blocked on the vendor sandbox.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Sami Kefi/ })).toBeNull();
  });

  it("makes starting with the manager the page, with the first agenda picked from the year", async () => {
    state.list = list({ startWithManager: { with: karim } });
    state.start = {
      with: karim,
      defaultCadence: "EveryTwoWeeks",
      suggestions: [{ kind: "Objective", sourceId: "o1", cycleId: "c1", label: "Ship the gateway", status: "AtRisk", href: "/x", at: null, percent: null, by: null, dueDate: null, goalTitle: null, note: null }],
    };
    render(<OneOnOnesWorkspace />);
    expect(screen.getByRole("heading", { name: "1:1s with Karim Haddad" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Put Ship the gateway on the first agenda" }).getAttribute("data-state")).toBe("checked");
    fireEvent.click(screen.getByRole("button", { name: "Start 1:1s" }));
    await vi.waitFor(() => expect(state.startMutate).toHaveBeenCalled());
    const request = state.startMutate.mock.calls[0]![0] as { withEmployeeId: string; agenda: { sourceKind?: string; sourceId?: string }[] };
    expect(request.withEmployeeId).toBe("karim");
    expect(request.agenda).toEqual([expect.objectContaining({ sourceKind: "Objective", sourceId: "o1" })]);
  });
});

const item = (overrides: Partial<OneOnOneMeetingDto["agenda"][number]> = {}): OneOnOneMeetingDto["agenda"][number] => ({
  id: "i1", text: "Training budget", authorEmployeeId: "nour", discussed: false, sourceKind: null, sourceId: null, href: null,
  note: "", noteRevision: 0, addedAt: "2030-01-01T10:00:00Z", carriedFromAt: null, ...overrides,
});

describe("the meeting page", () => {
  it("opens on the goal in trouble with what was said about it, and a note puts it on the agenda", async () => {
    state.series = series({
      context: { goals: [{ id: "o1", cycleId: "c1", title: "Vendor API rollout", status: "AtRisk", percent: 42, pace: 52, lastNote: "Blocked on the vendor sandbox.",
        lastNoteAt: "2030-01-02T10:00:00Z", startDate: "2030-01-01", endDate: "2030-12-31" }],
        planApproved: true, planDue: null, latestPraise: null, joinedOn: null, unit: null },
      upcoming: meeting({
        agenda: [item()],
        suggestions: [{ kind: "Objective", sourceId: "o1", cycleId: "c1", label: "Integrate the vendor API", status: "AtRisk", href: "/x",
          at: "2030-01-02T10:00:00Z", percent: 42, by: null, dueDate: null, goalTitle: null, note: null },
          { kind: "Feedback", sourceId: "f1", cycleId: null, label: "Feedback from Omar Ali about Vendor API rollout", status: null, href: "/f",
            at: "2030-01-03T10:00:00Z", percent: null, by: "omar", dueDate: null, goalTitle: null, note: "Ask the vendor for a second sandbox.", goalId: "o1" }],
      }),
    });
    state.commands.addAgendaItem!.mutateAsync = vi.fn(async () => series());
    render(<SeriesRecord seriesId="s1" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("1:1 with Nour");
    expect(screen.getByRole("button", { name: /Integrate the vendor API/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("should be 52%")).toBeTruthy();
    expect(screen.getByText("Blocked on the vendor sandbox.")).toBeTruthy();
    expect(screen.getByText("Ask the vendor for a second sandbox.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Feedback from Omar/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Add a note" }));
    const note = screen.getByPlaceholderText("Notes, both of you see these");
    fireEvent.change(note, { target: { value: "Pairing with Omar this week." } });
    fireEvent.blur(note);
    await vi.waitFor(() => expect(state.commands.addAgendaItem!.mutateAsync).toHaveBeenCalledWith({
      meetingId: "m1",
      request: expect.objectContaining({ sourceKind: "Objective", sourceId: "o1", note: "Pairing with Omar this week." }),
    }));
    expect(screen.getAllByRole("button", { name: "Add a task" }).length).toBeGreaterThan(0);
  });

  it("keeps a task under the goal it was agreed for, and the others apart", async () => {
    const task = { ownerEmployeeId: "nour", dueDate: null, done: false, doneAt: null, createdInMeetingId: "m1", createdInMeetingAt: "2030-01-02T10:00:00Z",
      createdByEmployeeId: "karim", carriedOver: false, overdue: false };
    state.series = series({
      context: { goals: [{ id: "o1", cycleId: "c1", title: "Vendor API rollout", status: "AtRisk", percent: 42, pace: 52, lastNote: null, lastNoteAt: null,
        startDate: "2030-01-01", endDate: "2030-12-31" }], planApproved: true, planDue: null, latestPraise: null, joinedOn: null, unit: null },
      upcoming: meeting({
        agenda: [item({ sourceKind: "Objective", sourceId: "o1", text: "Vendor API rollout" })],
        actions: [{ ...task, id: "a1", text: "Call the vendor", objectiveId: "o1", done: true, doneAt: "2030-01-02T10:00:00Z" }, { ...task, id: "a2", text: "Book the training", objectiveId: null }],
      }),
    });
    render(<SeriesRecord seriesId="s1" />);
    const loose = screen.getByRole("heading", { name: "New tasks" }).parentElement!;
    expect(within(loose).getByText("Book the training")).toBeTruthy();
    expect(within(loose).queryByText("Call the vendor")).toBeNull();
    expect(screen.getAllByText("Call the vendor")).toHaveLength(1);

    // Ticked by mistake: a second click opens it again.
    const done = screen.getByRole("checkbox", { name: "Call the vendor" });
    expect(done.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(done);
    expect(state.commands.setActionDone!.mutate).toHaveBeenCalledWith({ actionId: "a1", done: false });

    fireEvent.click(screen.getByRole("button", { name: "Add a task" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a task" }), { target: { value: "Test the sandbox" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await vi.waitFor(() => expect(state.commands.addAction!.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Test the sandbox", ownerEmployeeId: "nour", objectiveId: "o1" })));
  });

  it("saves a note on an item against its revision and shows it noted", async () => {
    state.series = series({ upcoming: meeting({ agenda: [item({ discussed: true, note: "Approved", noteRevision: 3 })] }) });
    state.commands.setAgendaNote!.mutateAsync = vi.fn(async () => series());
    render(<SeriesRecord seriesId="s1" />);
    expect(screen.getByText("Discussed")).toBeTruthy();
    fireEvent.click(screen.getByText("Training budget"));
    const note = screen.getByPlaceholderText("Notes, both of you see these");
    fireEvent.change(note, { target: { value: "Approved, 2 courses" } });
    fireEvent.blur(note);
    await vi.waitFor(() => expect(state.commands.setAgendaNote!.mutateAsync).toHaveBeenCalledWith({
      meetingId: "m1", itemId: "i1", text: "Approved, 2 courses", expectedRevision: 3,
    }));
  });
});
