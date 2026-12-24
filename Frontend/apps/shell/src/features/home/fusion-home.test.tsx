import type { Guidance, MyWelcomeDto } from "@repo/api";
import { render as baseRender, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";
import type { AuthUser } from "@repo/auth";
import type * as AuthModule from "@repo/auth";
import type * as DsShell from "@repo/ds/shell";
import type * as DsIcons from "@repo/ds/icons";
import type { FusionUpcoming, FusionWorkItem, PersonPerformanceSummaryDto } from "@repo/api";
import type { CompanyArrivals } from "@repo/api/query";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { FusionHomeContent as FusionHome } from "./fusion-home";
import { HomeFrame } from "./home-frame";
import { FirstYearButton } from "./home-company";

type ModuleState = { key: string; label: string; status: "loading" | "ready" | "error" };

const mocks = vi.hoisted(() => ({
  hideSetup: vi.fn(),
  user: null as AuthUser | null,
  welcome: null as MyWelcomeDto | null,
  guidance: { guideHidden: false, toursOff: false, tours: {}, active: null } as Guidance,
  update: vi.fn(),
  work: { items: [] as FusionWorkItem[], modules: [] as ModuleState[] },
  requested: [] as string[],
  praise: { data: undefined as unknown, error: null as Error | null },
  praiseEnabled: [] as boolean[],
  react: vi.fn(),
  upcoming: { items: [] as FusionUpcoming[], modules: [] as ModuleState[] },
  card: { jobTitle: "QA Automation Engineer", orgUnitName: "Consulting A" } as { jobTitle: string | null; orgUnitName: string | null } | null,
  summary: null as PersonPerformanceSummaryDto | null,
  guide: { pending: false, steps: [] as { key: string; done: boolean }[], doneCount: 0, open: null as string | null, people: 1, faces: [] as { key: string; name: string; photoUrl: string | null }[] },
  guideEnabled: [] as boolean[],
  around: [] as unknown[],
  arrivals: null as CompanyArrivals | null,
  remind: vi.fn(),
}));

vi.mock("@repo/performance-ui", async (original) => ({ ...(await original<object>()), RequestPanel: () => null }));
vi.mock("@repo/api/photo", () => ({ usePersonPhoto: () => null }));
vi.mock("@repo/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createPerformanceApi: () => ({
    getPersonSummary: async () => mocks.summary,
    getWorkspaceContext: async () => ({ capabilities: { administers: false }, selected: null }),
  }),
}));

function render(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return baseRender(
    <IntlTestProvider locale="en" messages={shellMessages.en}>
      <QueryClientProvider client={client}><HomeFrame>{ui}</HomeFrame></QueryClientProvider>
    </IntlTestProvider>,
  );
}

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));

vi.mock("@repo/auth", async (importOriginal) => {
  // The shared sidebar's page hooks read the package's own auth context; the DS frame with the mocked navigation stands in.
  const { FusionSidebar: Frame } = await vi.importActual<typeof DsShell>("@repo/ds/shell");
  const { Home } = await vi.importActual<typeof DsIcons>("@repo/ds/icons");
  const { useFusionNavigation } = await import("@repo/api/query");
  const pages: Record<string, DsShell.ShellNavItem[]> = {
    core: [{ label: "People", href: "/people", icon: Home }],
    performance: [{ label: "Year", href: "/", icon: Home, exact: true }],
  };
  const original = await importOriginal<typeof AuthModule>();
  const { useSetupGuide } = await import("@repo/api/query");
  return {
    ...original,
    useAuth: () => ({ user: mocks.user, isLoading: false, logout: vi.fn() }),
    // The shared bell reads auth internally. Keep the real bell control in the frame with an empty feed.
    useFusionBell: (): ReturnType<typeof original.useFusionBell> => ({
      enabled: Boolean(mocks.user?.tenantId),
      props: {
        items: [], unreadCount: 0, modules: [], waiting: [], arrival: null,
        popups: false, sound: false, photos: new Map(),
        onMarkAllRead: vi.fn(), onMarkRead: vi.fn(), onReact: vi.fn(), onRetry: () => undefined,
      },
      find: () => undefined,
      markRead: async () => {},
    }),
    // The shared setup reads the package's own auth context; here it reads the mocked viewer.
    useCompanySetup: () => {
      const admin = original.canViewTenantAdministration(mocks.user);
      const guide = useSetupGuide({ enabled: admin, selfEmployeeId: mocks.user?.employeeId });
      return { show: admin && (guide.pending || guide.open !== null), finished: admin && !guide.pending && guide.open === null && guide.steps.length > 0, guide, hide: mocks.hideSetup };
    },
    useNotificationAlerts: () => ({ alerts: { popups: true, sound: true }, save: vi.fn(), saving: false }),
    YourMenu: () => null,
    TopBarSearch: () => null,
    AskFusion: () => null,
    FusionSidebar: ({ activePath }: { activePath: string }) => {
      const navigation = useFusionNavigation(null, []);
      return (
        <Frame
          tenantName={navigation.tenantName}
          homeCount={navigation.homeCount}
          modules={navigation.modules
            .filter((module) => (mocks.user as { moduleEntitlements?: string[] }).moduleEntitlements?.includes(module.key === "core" ? "CoreHR" : module.key === "performance" ? "Performance" : "Learning") ?? true)
            .map((module) => ({ ...module, items: pages[module.key] }))}
          activePath={activePath}
        />
      );
    },
  };
});

vi.mock("@repo/api/query", () => ({
  useFusionWork: (modules: string[]) => {
    mocks.requested = modules;
    return {
      ...mocks.work,
      isLoading: false,
      failedModules: mocks.work.modules.filter((module) => module.status === "error"),
      refetch: vi.fn(),
    };
  },
  usePraiseFeed: (_query: unknown, options: { enabled?: boolean }) => {
    mocks.praiseEnabled.push(Boolean(options.enabled));
    return mocks.praise;
  },
  useReactToPraise: () => ({ mutate: mocks.react, isLoading: false }),
  useCompanyValues: () => ({ data: [] }),
  useFusionUpcoming: () => ({
    ...mocks.upcoming,
    isLoading: false,
    failedModules: mocks.upcoming.modules.filter((module) => module.status === "error"),
  }),
  useMyCard: () => ({ data: mocks.card ? { displayName: "Nour Ben Ali", ...mocks.card } : undefined }),
  useFusionNavigation: () => ({
    pending: false,
    tenantName: "Carthage Digital Group",
    homeCount: mocks.work.items.length,
    modules: [
      { key: "core", label: "Core HR", description: "People and organization", href: "/core", count: 1 },
      { key: "performance", label: "Performance", description: "Goals, conversations and reviews", href: "/performance", count: 2 },
      { key: "learning", label: "Learning", description: "Training and sessions", href: "/learning" },
    ],
    sectionCounts: {},
    recent: [],
    person: { name: "Nour Ben Ali", detail: "QA Automation Engineer", detailPending: false },
  }),
  usePhotos: () => new Map(),
  usePhoto: () => null,
  useTenantSummary: () => ({ data: { tenantId: "t", name: "Carthage Digital Group", language: "en", timeZone: "Africa/Tunis", logoUrl: null, brandColor: null } }),
  useCompanyWorkWeek: () => ({ data: { workingDays: [1, 2, 3, 4, 5] }, error: null }),
  useMyWelcome: () => ({ data: mocks.welcome ?? undefined, isLoading: false, error: null, refetch: vi.fn() }),
  useGuidance: () => ({ guidance: mocks.guidance, pending: false, update: mocks.update }),
  useMyTeam: () => ({ data: undefined }),
  useTeamPerformance: () => ({}),
  useTeamBand: () => ({
    team: { isLoading: false, data: { manager: { displayName: "Nour Ben Ali", jobTitle: null, photoUrl: null }, reportsTo: null, members: [] } },
    perf: { year: {} },
    members: [{ employeeId: "r", employeeKey: "E-R", name: "Rim Bouaziz", jobTitle: "Analyst", photo: null, joinsOn: null, events: [], oneOnOneAt: null, attention: null, away: false, review: null }],
    managerPhoto: null,
  }),
  useCompanyArrivals: (enabled: boolean) => (enabled && mocks.arrivals) || { loading: false, known: false, total: 0, here: 0, waiting: 0, uninvited: 0, people: [], remind: mocks.remind },
  useAroundTheCompany: () => ({ data: mocks.around, isLoading: false, error: null, refetch: vi.fn() }),
  useApiQuery: () => ({ data: undefined, isLoading: false }),
  useSetupGuide: (options: { enabled: boolean }) => {
    mocks.guideEnabled.push(options.enabled);
    return mocks.guide;
  },
  useFusionNotifications: () => ({
    items: [],
    unreadCount: 0,
    modules: [{ key: "performance", label: "Performance", status: "ready" }],
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  }),
}));

function grant(permissionKey: string, scope: "Self" | "Tenant" = "Self") {
  return { permissionKey, scope, label: "", group: "", helperText: null, allowedScopes: [scope] };
}

const employee: AuthUser = {
  userId: "u",
  tenantId: "t",
  tenantMembershipId: "m",
  moduleEntitlements: ["CoreHR", "Performance"],
  email: "nour@example.test",
  fullName: "Nour Ben Ali",
  roles: ["Employee"],
  employeeId: "e",
  accessProfiles: [],
  effectivePermissions: [grant("core.profile.self.view"), grant("performance.objective.self.manage")],
};

function welcomeOf(me: Partial<MyWelcomeDto["me"]> = {}, manager: MyWelcomeDto["manager"] = null): MyWelcomeDto {
  return {
    message: null,
    me: { employeeKey: "E-NB", displayName: "Nour Ben Ali", jobTitle: null, unit: null, parentUnit: null, place: null, startedOn: "2020-01-01", photoUrl: null, hasAbout: false, ...me },
    manager, managerUnit: null, managersManager: null, teammates: [], teammateCount: 0, reports: [], reportCount: 0,
  };
}

const ready: ModuleState[] = [
  { key: "core", label: "Core HR", status: "ready" },
  { key: "performance", label: "Performance", status: "ready" },
];

describe("FusionHome", () => {
  beforeEach(() => {
    mocks.user = employee;
    mocks.welcome = welcomeOf();
    mocks.guidance = { guideHidden: false, toursOff: false, tours: { "core.welcome": { state: "finished", at: "2020-01-01T00:00:00Z" } }, active: null };
    mocks.update.mockClear();
    mocks.praise = { data: { items: [], next: null }, error: null };
    mocks.praiseEnabled = [];
    mocks.around = [];
    mocks.arrivals = null;
    mocks.remind.mockReset();
    mocks.react.mockClear();
    mocks.upcoming = { items: [], modules: [{ key: "performance", label: "Performance", status: "ready" }] };
    mocks.summary = { currentCycle: null, reviews: null } as PersonPerformanceSummaryDto;
    mocks.guideEnabled = [];
    mocks.guide = { pending: false, steps: [], doneCount: 0, open: null, people: 1, faces: [] };
  });
  afterEach(() => cleanup());

  it("links to the first year's setup page", () => {
    render(<FirstYearButton />);
    expect(screen.getByRole("link", { name: /set up.*year/i }).getAttribute("href")).toBe("/performance/year/setup");
  });

  it("renders the frame, the greeting, and every piece of work in Needs you in the order it's due", async () => {
    mocks.work = {
      modules: ready,
      items: [
        { id: "b", module: "performance", kind: "update-request", title: "Update progress on Ship the playbook", href: "/performance/goals" },
        { id: "a", module: "performance", kind: "self-assessment", title: "Complete your self-assessment", dueOn: "2099-01-02", href: "/performance/reviews/1",
          actionLabel: "Write your self-assessment" },
      ],
    };
    render(<FusionHome />);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/, Nour$/);
    expect(screen.getByText("Fusion")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
    const needs = screen.getByRole("region", { name: "Needs you" });
    expect(needs.textContent).toContain("2");
    const links = Array.from(needs.querySelectorAll("a")).map((link) => link.getAttribute("href"));
    expect(links).toEqual(["/performance/reviews/1", "/performance/goals"]);
    expect(screen.getByRole("link", { name: "Write your self-assessment" })).toBeTruthy();
    expect(mocks.requested).toEqual(["core", "performance"]);
  });

  it("opens an administrator's Home on the setup guide, its open step holding the import's drop", () => {
    mocks.user = { ...employee, effectivePermissions: [...employee.effectivePermissions, grant("access.assignments.view", "Tenant")] };
    mocks.work = { modules: ready, items: [] };
    mocks.guide = {
      pending: false,
      doneCount: 1,
      open: "organization",
      people: 1,
      faces: [],
      steps: [
        { key: "company", done: true },
        { key: "organization", done: false },
        { key: "invite", done: false },
        { key: "roles", done: false },
      ],
    };
    render(<FusionHome />);
    expect(screen.getByRole("heading", { level: 1, name: /^Welcome to Carthage Digital Group, / })).toBeTruthy();
    expect(screen.getByRole("list", { name: "1 of 4 done" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Your brand/ }).getAttribute("href")).toBe("/core/settings/brand");
    expect(screen.getAllByText("Your people").at(0)?.closest("li")?.getAttribute("aria-current")).toBe("step");
    expect(screen.getByRole("heading", { level: 2, name: "Your people" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Bring your people in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose the spreadsheet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Template" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Build by hand" }).getAttribute("href")).toBe("/core/organization");
    expect(screen.queryByText("Nothing needs you")).toBeNull();
  });

  it("ends the setup on the guide itself, then goes on to the everyday Home", () => {
    mocks.user = { ...employee, effectivePermissions: [...employee.effectivePermissions, grant("access.assignments.view", "Tenant")] };
    mocks.work = { modules: ready, items: [] };
    mocks.guide = {
      pending: false,
      doneCount: 4,
      open: null,
      people: 250,
      faces: [],
      steps: (["company", "organization", "invite", "roles"] as const).map((key) => ({ key, done: true })),
    };
    render(<FusionHome />);
    expect(screen.getByRole("heading", { level: 2, name: "Carthage Digital Group is set up" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "4 of 4 done" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Go to your Home" }));
    expect(mocks.hideSetup).toHaveBeenCalledOnce();
  });

  it("leads the band with the first thing in Needs you, and its row steps back to an outline (B-821)", async () => {
    mocks.work = {
      modules: ready,
      items: [
        { id: "later", module: "performance", kind: "self-review-note", title: "Later", dueOn: "2099-02-01", href: "/later", actionLabel: "Do it later" },
        { id: "goal", module: "performance", kind: "team-goal", title: "Write the team goal for Design", dueOn: "2099-01-05", href: "/performance/goals?write=1", actionLabel: "Write the team's goal" },
      ],
    };
    render(<FusionHome />);
    const [main, row] = await screen.findAllByRole("link", { name: "Write the team's goal" });
    expect(main!.closest("section")!.getAttribute("aria-labelledby")).toBe("home-band-title");
    expect(main!.getAttribute("href")).toBe("/performance/goals?write=1");
    expect(main!.dataset.variant).toBe("default");
    expect(row!.dataset.variant).toBe("outline");
  });

  it("never reads the guide for someone who doesn't run the company", () => {
    mocks.work = { modules: ready, items: [] };
    render(<FusionHome />);
    expect(mocks.guideEnabled.every((enabled) => !enabled)).toBe(true);
    expect(screen.queryByText(/^Set up /)).toBeNull();
  });

  it("shows an approved year as each goal's line, state and measure, and Update a goal opens the one behind (D-112)", async () => {
    mocks.work = { modules: ready, items: [] };
    mocks.summary = {
      employeeId: "e", displayName: "Nour Ben Ali", jobTitle: null, orgUnitName: null, stableEmployeeKey: null, relation: "Self",
      currentCycle: { cycleId: "c", cycleName: "FY2027 Cycle", cycleState: "Active", phase: "Execution", isParticipant: true,
        planId: "p", planStatus: "Approved", overallProgress: 39, planHref: "/performance/goals",
        objectives: [
          { objectiveId: "o1", number: 1, title: "Cut flaky tests under 2%", alignedTo: null, weight: 50, progress: 40, href: "#", status: "OnTrack",
            startDate: "2026-01-01", endDate: "2026-12-31", measure: "6 → 2 %", current: 2.6, lastProgressAt: null, statusSince: null, line: [{ at: "2026-06-01", progress: 40 }] },
          { objectiveId: "o2", number: 2, title: "Automate the regression suite", alignedTo: null, weight: 50, progress: 58, href: "#", status: "AtRisk",
            startDate: "2026-01-01", endDate: "2026-12-31", measure: "Manual percentage", current: 58, lastProgressAt: null, statusSince: null, line: [] },
        ],
        reviewerName: null, weightTotal: 100, lastUpdateAt: null, startDate: "2026-01-01", endDate: "2026-12-31" },
      reviews: null, development: null, praise: null, feedback: null, oneOnOne: null,
    } as unknown as PersonPerformanceSummaryDto;
    render(<FusionHome />);
    expect(await screen.findByText("Cut flaky tests under 2%")).toBeTruthy();
    expect(screen.getByText("On track")).toBeTruthy();
    expect(screen.getByText("At risk")).toBeTruthy();
    expect(screen.getByText("58%")).toBeTruthy();
    expect(screen.getByText(/^49% of your year done, /)).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Update progress" })[0]!.getAttribute("href")).toBe("/performance/goals?cycle=c&objective=o1&mode=record");
    expect(screen.getByRole("link", { name: "Update a goal" }).getAttribute("href")).toBe("/performance/goals?cycle=c&objective=o2&mode=record");
  });

  it("offers only the modules the person can enter and reads only their work", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"] };
    mocks.work = { modules: [ready[0]!], items: [] };
    render(<FusionHome />);
    expect(screen.queryByRole("link", { name: "Performance" })).toBeNull();
    expect(mocks.requested).toEqual(["core"]);
  });

  it("shows the company's week and its praise beside the work, each answered in place (D-114)", async () => {
    mocks.work = { modules: ready, items: [] };
    mocks.around = [
      { kind: "Joins", date: "2099-01-05", employeeId: "rs", employeeKey: "E-RS", displayName: "Rania Sahli", jobTitle: "Product Analyst", photoUrl: null, years: null, daysOff: null },
      { kind: "Anniversary", date: "2099-01-06", employeeId: "ta", employeeKey: "E-TA", displayName: "Tarek Ayari", jobTitle: "UX Design Manager", photoUrl: null, years: 4, daysOff: null },
      { kind: "Back", date: "2099-01-07", employeeId: "ks", employeeKey: "E-KS", displayName: "Khaled Sassi", jobTitle: null, photoUrl: null, years: null, daysOff: 22 },
    ];
    mocks.praise = {
      data: {
        next: null,
        items: [{
          id: "p1", author: { id: "a", name: "Amine Jaziri" }, recipients: [{ id: "e", name: "Nour Ben Ali" }],
          value: { id: "v", name: "Ownership" }, message: "You ran the cut-over with zero downtime.", givenAt: "2026-10-17T08:00:00Z",
          reactions: [{ kind: "Celebrate", count: 1, mine: false }], canDelete: false,
        }],
      },
      error: null,
    };
    render(<FusionHome />);
    expect(await screen.findByRole("heading", { name: "Around Carthage Digital Group" })).toBeTruthy();
    expect(screen.getByText("Rania Sahli")).toBeTruthy();
    expect(screen.getByText(/^4 years here/)).toBeTruthy();
    expect(screen.getByText("Khaled Sassi")).toBeTruthy();
    expect(screen.getByText("Back after 3 weeks off")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Welcome Rania Sahli with praise" }).getAttribute("href")).toBe("/performance/feedback?tab=praise&compose=praise&to=rs");
    expect(screen.getByRole("link", { name: "Congratulate Tarek Ayari with praise" }).textContent).toBe("Congrats");
    expect(screen.getByRole("link", { name: "Say hi to Khaled Sassi with praise" })).toBeTruthy();
    expect(screen.getByText("Ownership")).toBeTruthy();
    for (const link of screen.getAllByRole("link", { name: "Give praise" })) expect(link.getAttribute("href")).toBe("/performance/feedback?tab=praise&compose=praise");
    expect(screen.getByText("To you")).toBeTruthy();
    screen.getByRole("button", { name: "Celebrate, 1" }).click();
    expect(mocks.react).toHaveBeenCalledWith({ praiseId: "p1", kind: "Celebrate", add: true });
  });

  it("leads an administrator with the company coming in, names who just arrived, and reminds the last few", async () => {
    const person = (id: string, name: string, here: boolean) => ({ id, key: id, name, job: null, reports: 0, here, invited: !here });
    const company = (here: number) => ({
      loading: false, known: true, total: 10, here, waiting: 10 - here, uninvited: 0, remind: mocks.remind,
      people: Array.from({ length: 10 }, (_, i) => person(i ? `p${i}` : "e", i ? `Person ${i}` : "Nour Ben Ali", i < here)),
    });
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"], effectivePermissions: [...employee.effectivePermissions, grant("access.assignments.view", "Tenant"), grant("core.access.manage", "Tenant")] };
    mocks.work = { modules: [ready[0]!], items: [] };
    mocks.arrivals = company(1);
    mocks.remind.mockResolvedValue({ reminded: 2, failed: 0 });
    const { rerender } = render(<FusionHome />);
    const again = () => rerender(
      <IntlTestProvider locale="en" messages={shellMessages.en}>
        <QueryClientProvider client={new QueryClient()}><HomeFrame><FusionHome /></HomeFrame></QueryClientProvider>
      </IntlTestProvider>,
    );
    expect(screen.getByText("9 people are on their way in")).toBeTruthy();
    expect(screen.queryByText(/just came in/)).toBeNull();
    mocks.arrivals = company(2);
    again();
    expect(screen.getByText("2 of 10 are in")).toBeTruthy();
    expect(screen.getByText("Person 1 just came in")).toBeTruthy();
    mocks.arrivals = company(8);
    again();
    fireEvent.click(screen.getByRole("button", { name: "Remind 2 people" }));
    expect((await screen.findByRole("status")).textContent).toBe("2 people reminded");
  });

  it("has no praise and asks for none without Performance", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"] };
    mocks.work = { modules: [ready[0]!], items: [] };
    render(<FusionHome />);
    expect(mocks.praiseEnabled.every((enabled) => !enabled)).toBe(true);
    expect(screen.queryByRole("link", { name: "Give praise" })).toBeNull();
  });
});
