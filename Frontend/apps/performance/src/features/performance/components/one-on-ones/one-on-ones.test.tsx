import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OneOnOneMeetingDto, OneOnOneSeriesDto } from "@repo/api";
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

const item = (overrides: Partial<OneOnOneMeetingDto["agenda"][number]> = {}): OneOnOneMeetingDto["agenda"][number] => ({
  id: "i1", text: "Training budget", authorEmployeeId: "nour", discussed: false, sourceKind: null, sourceId: null, href: null,
  note: "", noteRevision: 0, addedAt: "2030-01-01T10:00:00Z", carriedFromAt: null, ...overrides,
});

describe("the meeting page", () => {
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
