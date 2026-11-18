import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { AssistantEvent, AssistantStartDto, CoreSearchDto } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "../messages/en.json";
import { AskFusion } from "../components/ask-fusion";
import { TopBarSearch } from "../components/top-bar-search";
import { canAskFusion, groupRows, nextAnniversary, onOpenAskFusion, personKeyOn, readsAsQuestion, whenGroup } from "../components/ask-fusion-model";

const grant = (permissionKey: string, scope: string) => ({ permissionKey, scope, label: "", group: "", helperText: null, allowedScopes: [] });

const state = vi.hoisted(() => ({
  user: null as unknown,
  start: undefined as AssistantStartDto | undefined,
  events: [] as AssistantEvent[],
  asked: [] as { question: string; page: string }[],
  core: undefined as CoreSearchDto | undefined,
  posts: [] as { path: string; body: unknown }[],
  around: [] as unknown[],
}));

vi.mock("../auth-context", () => ({ useAuth: () => ({ user: state.user, isLoading: false }) }));
vi.mock("../view-as", () => ({ useViewAs: () => null }));
vi.mock("../module-navigation", () => ({
  useCorePages: () => ({ items: [{ href: "/" }, { href: "/people" }], pending: false, settings: false }),
  usePerformancePages: () => ({ items: [{ href: "/" }, { href: "/goals" }], pending: false, settings: false }),
}));
vi.mock("@repo/api/react", async (original) => ({
  ...(await original<object>()),
  useFusionViewer: () => ({
    viewer: { userId: "u-1", tenantId: "t-1", fullName: "Amira Khelifi", employeeId: "e-amira", accountLabel: "", moduleEntitlements: ["CoreHR", "Performance", "Assistant"], enterableModules: ["core", "performance"], canOpenOwnProfile: true },
    isLoading: false,
  }),
}));
vi.mock("@repo/api", async (original) => ({
  ...(await original<object>()),
  createPlatformApiClient: () => ({
    get: async () => null,
    put: async () => null,
    delete: async () => null,
    post: async (path: string, body: unknown) => {
      state.posts.push({ path, body });
      return path.endsWith("/propose") ? { change: { id: `c-${state.posts.length}` }, request: null } : null;
    },
  }),
  askAssistant: async (request: { question: string; page: string }, onEvent: (event: AssistantEvent) => void) => {
    state.asked.push(request);
    for (const event of state.events) onEvent(event);
  },
}));
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<object>()),
  useApiQuery: () => ({ data: state.start, isLoading: !state.start, error: null }),
  useAroundTheCompany: () => ({ data: state.around }),
  useGuidance: () => ({ guidance: { guideHidden: false, toursOff: false, tours: {}, active: null }, pending: false, update: () => {} }),
  useFusionSearch: () => {
    const result = <T,>(data: T | undefined) => ({ data, error: null, isLoading: false, isFetching: false });
    return { core: result(state.core), performance: result(undefined) };
  },
}));

const admin = {
  userId: "u-1",
  tenantId: "t-1",
  moduleEntitlements: ["CoreHR", "Performance"],
  roles: [] as string[],
  employeeId: "e-amira",
  effectivePermissions: [grant("core.employee.view", "Tenant"), grant("core.overview.view", "Tenant"), grant("core.settings.view", "Tenant"), grant("core.settings.manage", "Tenant")],
};

const wrap = (node: React.ReactNode) => render(<IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>{node}</IntlTestProvider>);

beforeEach(() => {
  state.user = admin;
  state.start = { answers: "on", context: null };
  state.events = [];
  state.asked = [];
  state.core = undefined;
  state.posts = [];
  state.around = [];
});

describe("Ask Fusion's rules", () => {
  it("reads a question by its mark, its first word or its length, in each language", () => {
    expect(readsAsQuestion("who reports to omar")).toBe(true);
    expect(readsAsQuestion("omar?")).toBe(true);
    expect(readsAsQuestion("combien de personnes")).toBe(true);
    expect(readsAsQuestion("كم عدد")).toBe(true);
    expect(readsAsQuestion("omar")).toBe(false);
    expect(readsAsQuestion("omar mansour")).toBe(false);
  });

  it("groups dated rows by when, from today, and finds the next anniversary", () => {
    expect(whenGroup("2026-11-15", "2026-11-15")).toBe("today");
    expect(whenGroup("2026-11-21", "2026-11-17")).toBe("thisWeek");
    expect(whenGroup("2026-11-25", "2026-11-17")).toBe("nextWeek");
    expect(whenGroup("2026-12-07", "2026-11-17")).toBe("later");
    const row = (date: string) => ({ employeeKey: date, employeeId: null, name: date, photoUrl: null, jobTitle: null, unit: null, relation: null, moment: "anniversary" as const, date, years: 3, status: null, progress: null });
    expect(groupRows([row("2026-11-14"), row("2026-11-15"), row("2026-12-07")], "2026-11-15").map((g) => [g.group, g.rows.length])).toEqual([["today", 1], ["later", 1]]);
    expect(nextAnniversary("2022-01-06", "2026-11-15")).toEqual({ years: 5, date: "2027-01-06" });
    expect(personKeyOn("/core/people/aicha")).toBe("aicha");
    expect(personKeyOn("/core/people/add")).toBeNull();
  });

  it("is there only in a company that has it, and never while seeing as someone", () => {
    const viewer = (moduleEntitlements: string[], tenantId: string | null = "t-1") => ({ tenantId, moduleEntitlements });
    expect(canAskFusion(viewer(["CoreHR", "Assistant"]), false)).toBe(true);
    expect(canAskFusion(viewer(["CoreHR", "Performance"]), false)).toBe(false);
    expect(canAskFusion(viewer(["CoreHR", "Assistant"]), true)).toBe(false);
    expect(canAskFusion(viewer(["Assistant"], null), false)).toBe(false);
    expect(canAskFusion(null, false)).toBe(false);
  });
});

describe("Ask Fusion", () => {
  it("says hello about the coming anniversary on other pages, never on Home, which shows it already", async () => {
    state.around = [{ kind: "Anniversary", displayName: "Tarek Ayari", photoUrl: null, date: "2099-11-21", years: 4 }];
    const at = (pathname: string) => Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, pathname } });
    at("/people");
    const first = wrap(<AskFusion />);
    expect(await screen.findByText(/Tarek has 4 years on/)).toBeInTheDocument();
    first.unmount();
    at("/");
    wrap(<AskFusion />);
    await act(async () => {});
    expect(screen.queryByText(/Tarek has 4 years/)).toBeNull();
  });

  it("opens from the bubble, shows each lookup as it lands, then the answer as rows from the lookup", async () => {
    state.events = [
      { type: "lookup", id: "L1", kind: "moments", state: "running", subject: "30", count: null, faces: null },
      { type: "lookup", id: "L1", kind: "moments", state: "done", subject: "30", count: 1, faces: [{ name: "Aymen Ben Salem", photoUrl: null }] },
      {
        type: "answer", text: "Aymen has 3 years today.", pages: [], followups: ["Only my team"], asOf: "2026-11-15",
        lookedAt: [{ kind: "moments", subject: "30", count: 1 }],
        blocks: [{ kind: "people", total: 1, people: [{ employeeKey: "aymen", employeeId: "e-1", name: "Aymen Ben Salem", photoUrl: null, jobTitle: "Recruitment Partner", unit: null, relation: null, moment: "anniversary", date: "2099-01-01", years: 3, status: null, progress: null }] }],
      },
    ];
    wrap(<AskFusion />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Fusion, Ctrl J" }));
    fireEvent.click(await screen.findByRole("button", { name: "Whose work anniversaries are coming up?" }));

    expect(await screen.findByText("Aymen has 3 years today.")).toBeInTheDocument();
    expect(screen.getByText("Aymen Ben Salem")).toBeInTheDocument();
    expect(screen.getByText("3 years")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Only my team" })).toBeInTheDocument();
    expect(screen.getByText(/Looked at People and their start dates/)).toBeInTheDocument();
    expect(state.asked[0]?.question).toBe("Whose work anniversaries are coming up?");
  });

  it("offers Show me on a how-to answer naming one of the asker's tours, and steps aside while it runs", async () => {
    state.user = { ...admin, effectivePermissions: [...admin.effectivePermissions, grant("core.employee.manage", "Tenant")] };
    const assign = vi.fn();
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, pathname: "/performance/goals", assign } });
    state.events = [
      { type: "answer", text: "Open their page from People, then Make a change.", pages: ["people"], followups: [], asOf: "2026-11-17", lookedAt: [], blocks: [], tour: "core.change-manager" },
    ];
    wrap(<AskFusion />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Fusion, Ctrl J" }));
    const input = await screen.findByRole("textbox");
    fireEvent.change(input, { target: { value: "How do I change someone's manager?" } });
    fireEvent.submit(input.closest("form")!);

    expect(await screen.findByText("Open their page from People, then Make a change.")).toBeInTheDocument();
    // The asker's own tours go with the question.
    expect((state.asked[0] as { tours?: { id: string }[] }).tours?.map((tour) => tour.id)).toContain("core.change-manager");
    expect(screen.getByRole("button", { name: "Open People" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show me" }));

    // Another app's page: its screen, started from Ask Fusion; the window stepped aside, the bubble brings it back.
    expect(assign).toHaveBeenCalledWith("/core/people?tour=core.change-manager&from=ask");
    expect(screen.queryByRole("region", { name: "Ask Fusion" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ask Fusion, Ctrl J" }));
    expect(screen.getByText("Open their page from People, then Make a change.")).toBeVisible();
  });

  it("offers no Show me for a tour the asker can't take", async () => {
    state.events = [
      { type: "answer", text: "Open their page from People, then Make a change.", pages: ["people"], followups: [], asOf: "2026-11-17", lookedAt: [], blocks: [], tour: "core.change-manager" },
    ];
    wrap(<AskFusion />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Fusion, Ctrl J" }));
    const input = await screen.findByRole("textbox");
    fireEvent.change(input, { target: { value: "How do I change someone's manager?" } });
    fireEvent.submit(input.closest("form")!);
    expect(await screen.findByText("Open their page from People, then Make a change.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show me" })).toBeNull();
  });

  it("shows what people wrote as quotes saying what each is, who wrote it for whom, and when", async () => {
    state.events = [
      { type: "lookup", id: "L1", kind: "texts", state: "done", subject: "launch", count: 2, faces: null },
      {
        type: "answer", text: "Leila praised Rim for the launch.", pages: [], followups: [], asOf: "2026-11-15",
        lookedAt: [{ kind: "texts", subject: "launch", count: 2 }],
        blocks: [{ kind: "quotes", quotes: [
          { kind: "praise", text: "Great launch, Rim!", who: "Leila Baccouche", about: "Rim Mahjoub", date: "2026-11-10", href: "/performance/feedback" },
          { kind: "note", text: "Worried about the launch dates", who: null, about: "Rim Mahjoub", date: null, href: "/performance/one-on-ones/s-1" },
        ] }],
      },
    ];
    wrap(<AskFusion />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Fusion, Ctrl J" }));
    fireEvent.click(await screen.findByRole("button", { name: "Whose work anniversaries are coming up?" }));

    expect(await screen.findByText("Great launch, Rim!")).toBeInTheDocument();
    expect(screen.getByText(/^Praise · Leila Baccouche to Rim Mahjoub · /)).toBeInTheDocument();
    expect(screen.getByText("Your 1:1 note · Rim Mahjoub")).toBeInTheDocument();
    expect(screen.getByText(/Looked at What people wrote/)).toBeInTheDocument();
  });

  it("with answers off says so once and still finds people, with the way to turn them on for who may", async () => {
    state.start = { answers: "off", context: null };
    state.core = { people: [{ employeeKey: "omar", employeeId: "e-2", displayName: "Omar Mansour", photoUrl: null, jobTitle: "VP, Engineering", unitName: null, place: null, relation: "Report" }], peopleTotal: 1, units: [], places: [], jobs: [], reports: [], orgChart: false };
    wrap(<AskFusion />);
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "j", ctrlKey: true })); });
    expect(await screen.findByText("Answers are off in your company.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn on in Settings" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Your question" }), { target: { value: "omar" } });
    expect(await screen.findByText("Omar Mansour")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ask" })).not.toBeInTheDocument();
    expect(state.asked).toEqual([]);
  });

  it("from the top bar's search, a typed question puts Ask Fusion first and hands the question over", async () => {
    state.core = { people: [], peopleTotal: 0, units: [], places: [], jobs: [], reports: [], orgChart: false };
    const opened: (string | undefined)[] = [];
    const stop = onOpenAskFusion((question) => opened.push(question));
    wrap(<TopBarSearch />);
    const box = screen.getByRole("combobox");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "who reports to omar" } });
    await waitFor(() => expect(screen.getAllByRole("option")[0]).toHaveTextContent("Ask Fusion"));
    fireEvent.keyDown(box, { key: "Enter" });
    expect(opened).toEqual(["who reports to omar"]);
    stop();
  });

  it("confirms a drafted change once, sending only the checked people to Core HR, and undoes it", async () => {
    const person = (key: string, name: string) => ({ employeeKey: key, employeeId: `e-${key}`, name, photoUrl: null, jobTitle: "Engineer", unit: null, relation: null, moment: null, date: null, years: null, status: null, progress: null });
    const request = { job: { effectiveDate: "2099-12-01", managerEmployeeId: "e-tarek" }, throughAssistant: true };
    state.events = [
      {
        type: "answer", text: "Ready to confirm. Sofiene isn't on your team.", pages: [], followups: [], asOf: "2026-11-16", lookedAt: [],
        blocks: [{
          kind: "change", date: "2099-12-01", to: person("tarek", "Tarek Ayari"), from: person("mariam", "Mariam Gharbi"),
          items: [
            { person: person("meriem", "Meriem Haddad"), state: "ready", message: null, canUndo: true, request },
            { person: person("sofiene", "Sofiene Jaziri"), state: "refused", message: "Sofiene Jaziri isn't on your team.", canUndo: false, request: null },
          ],
          reach: [{ name: "Tarek Ayari", faces: [], joining: [{ name: "Meriem Haddad", photoUrl: null }], before: 4, after: 5 }],
        }],
      },
    ];
    wrap(<AskFusion />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Fusion, Ctrl J" }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Your question" }), { target: { value: "Move Meriem and Sofiene to Tarek" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "Your question" }).closest("form")!);

    // Nothing is sent before the click; the refused person stays out of it, in Core HR's words.
    expect(await screen.findByText("Sofiene Jaziri isn't on your team.")).toBeInTheDocument();
    expect(state.posts).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /^Move 1 person on/ }));

    expect(await screen.findByText(/1 change, made through Ask Fusion/)).toBeInTheDocument();
    expect(state.posts).toEqual([{ path: "/corehr/changes/people/meriem/propose", body: request }]);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("Undone. Nothing changed.")).toBeInTheDocument();
    expect(state.posts.at(-1)?.path).toBe("/corehr/employees/people/changes/c-1/cancel");
  });
});
