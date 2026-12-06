// @vitest-environment happy-dom
import type { Guidance, MyWelcomeDto } from "@repo/api";
import { render as baseRender, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import type { AuthUser } from "@repo/auth";
import type * as AuthModule from "@repo/auth";
import type { FusionUpcoming, FusionWorkItem, PersonPerformanceSummaryDto } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { FusionHomeContent as FusionHome } from "./fusion-home";
import { HomeFrame } from "./home-frame";

type ModuleState = { key: string; label: string; status: "loading" | "ready" | "error" };

const mocks = vi.hoisted(() => ({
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
}));

vi.mock("@repo/api", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createPerformanceApi: () => ({
    getPersonSummary: async () => mocks.summary,
    getWorkspaceContext: async () => ({ capabilities: { administers: false }, selected: null }),
  }),
}));

function render(ui: ReactElement, locale: "en" | "fr" = "en") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return baseRender(
    <IntlTestProvider locale={locale} messages={shellMessages[locale]}>
      <QueryClientProvider client={client}><HomeFrame>{ui}</HomeFrame></QueryClientProvider>
    </IntlTestProvider>,
  );
}

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));

vi.mock("@repo/auth", async (importOriginal) => {
  // The shared sidebar's page hooks read the package's own auth context; the DS frame with the mocked navigation stands in.
  const { FusionSidebar: Frame } = await vi.importActual<typeof import("@repo/ds/shell")>("@repo/ds/shell");
  const { Home } = await vi.importActual<typeof import("@repo/ds/icons")>("@repo/ds/icons");
  const { useFusionNavigation } = await import("@repo/api/query");
  const pages: Record<string, import("@repo/ds/shell").ShellNavItem[]> = {
    core: [{ label: "People", href: "/people", icon: Home }],
    performance: [{ label: "Year", href: "/", icon: Home, exact: true }],
  };
  const original = await importOriginal<typeof AuthModule>();
  const { useSetupGuide } = await import("@repo/api/query");
  return {
    ...original,
    useAuth: () => ({ user: mocks.user, isLoading: false, logout: vi.fn() }),
    // The shared setup reads the package's own auth context; here it reads the mocked viewer.
    useCompanySetup: () => {
      const admin = original.canViewTenantAdministration(mocks.user);
      const guide = useSetupGuide({ enabled: admin, selfEmployeeId: mocks.user?.employeeId, performance: true });
      return { show: admin && (guide.pending || guide.open !== null), guide, hide: vi.fn() };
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
  useTeamBand: () => ({
    team: { isLoading: false, data: { manager: { displayName: "Nour Ben Ali", jobTitle: null, photoUrl: null }, reportsTo: null, members: [] } },
    perf: { year: {} },
    members: [{ employeeId: "r", employeeKey: "E-R", name: "Rim Bouaziz", jobTitle: "Analyst", photo: null, joinsOn: null, events: [], oneOnOneAt: null, attention: null, away: false }],
    managerPhoto: null,
  }),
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
    mocks.react.mockClear();
    mocks.upcoming = { items: [], modules: [{ key: "performance", label: "Performance", status: "ready" }] };
    mocks.summary = null;
    mocks.guideEnabled = [];
    mocks.guide = { pending: false, steps: [], doneCount: 0, open: null, people: 1, faces: [] };
  });
  afterEach(() => cleanup());

  it("renders the frame, the greeting, and every piece of work in Needs you in the order it's due", () => {
    mocks.work = {
      modules: ready,
      items: [
        { id: "b", module: "performance", kind: "update-request", title: "Update progress on Ship the playbook", href: "/performance/goals" },
        { id: "a", module: "performance", kind: "self-assessment", title: "Complete your self-assessment", dueOn: "2099-01-02", href: "/performance/reviews/1",
          actionLabel: "Write your self-assessment" },
      ],
    };
    render(<FusionHome />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/, Nour$/);
    expect(screen.getByText("Fusion")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
    const needs = screen.getByRole("region", { name: "Needs you" });
    expect(needs.textContent).toContain("2");
    const links = Array.from(needs.querySelectorAll("a")).map((link) => link.getAttribute("href"));
    expect(links).toEqual(["/performance/reviews/1", "/performance/goals"]);
    expect(screen.getByRole("link", { name: "Write your self-assessment" })).toBeTruthy();
    expect(mocks.requested).toEqual(["core", "performance"]);
  });

  it("speaks French around the work, which keeps the server's words", () => {
    mocks.work = {
      modules: [ready[0]!, { key: "performance", label: "Performance", status: "error" }],
      items: [{ id: "a", module: "core", kind: "access", title: "12 people don't have Fusion access yet", dueOn: "2099-01-02", href: "/core/people?view=not-signed-in" }],
    };
    render(<FusionHome />, "fr");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^(Bonjour|Bon après-midi|Bonsoir), Nour$/);
    expect(screen.getByRole("link", { name: /^Accueil/ })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Pour vous" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Cette semaine" })).toBeTruthy();
    expect(screen.getByText(/jours restants/)).toBeTruthy();
    expect(screen.getByText("12 people don't have Fusion access yet")).toBeTruthy();
    expect(screen.getByText(/^[A-Z][a-zé]+ \d{1,2} [a-zéû]+$/)).toBeTruthy();
  });

  it("on a quiet day says nothing needs the person in the band and pins what's next on the week (D-148)", () => {
    const soon = new Date(Date.now() + 2 * 86_400_000);
    soon.setHours(10, 0, 0, 0);
    const date = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, "0")}-${String(soon.getDate()).padStart(2, "0")}`;
    mocks.work = { modules: ready, items: [] };
    mocks.upcoming.items = [{ id: "m", module: "performance", kind: "one-on-one", title: "1:1 with Mariam Gharbi", date, at: soon.toISOString(), href: "/performance/one-on-ones/s1" }];
    render(<FusionHome />);
    expect(screen.queryByRole("heading", { name: "Needs you" })).toBeNull();
    expect(screen.getByText("Nothing needs you today")).toBeTruthy();
    const week = screen.getByRole("region", { name: "This week" });
    expect(week.querySelector("a")?.getAttribute("href")).toBe("/performance/one-on-ones/s1");
    expect(week.textContent).toContain("1:1 with Mariam Gharbi");
    expect(week.textContent).toContain("10:00");
  });

  it("says when nothing is on this week", () => {
    mocks.work = { modules: ready, items: [] };
    render(<FusionHome />);
    expect(screen.getByText("Nothing on this week")).toBeTruthy();
  });

  it("reads late work as late first, and lists this week's moments by day", () => {
    const day = (offset: number) => {
      const d = new Date(Date.now() + offset * 86_400_000);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    mocks.work = {
      modules: ready,
      items: [
        { id: "feedback", module: "performance", kind: "feedback-request", title: "Feedback for Rim", dueOn: day(5), href: "/performance/feedback/requests/r" },
        { id: "late", module: "performance", kind: "manager-assessment", title: "Assess Omar", dueOn: day(-1), href: "/performance/reviews/3" },
      ],
    };
    mocks.upcoming.items = [
      { id: "plans", module: "performance", kind: "plans-due", title: "Plans due", date: day(2), href: "/performance/goals" },
      { id: "far", module: "performance", kind: "cycle-end", title: "The year ends", date: day(10), href: "/performance" },
    ];
    render(<FusionHome />);
    const needs = screen.getByRole("region", { name: "Needs you" }).textContent ?? "";
    expect(needs.indexOf("Assess Omar")).toBeLessThan(needs.indexOf("Feedback for Rim"));
    expect(screen.getByText("1 day late")).toBeTruthy();
    const week = Array.from(screen.getByRole("region", { name: "This week" }).querySelectorAll("a")).map((a) => a.textContent ?? "");
    expect(week).toEqual(["Plans due"]);
  });

  it("names the company and the day over the greeting", () => {
    mocks.work = { modules: ready, items: [] };
    render(<FusionHome />);
    const band = screen.getByRole("region", { name: /, Nour$/ });
    expect(band.textContent).toContain("Carthage Digital Group");
    expect(band.textContent).toMatch(/[A-Z][a-z]+ \d{1,2} [A-Z][a-z]+/);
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
        { key: "performance", done: false },
      ],
    };
    render(<FusionHome />);
    expect(screen.getByRole("heading", { level: 1, name: /^Welcome to Carthage Digital Group, / })).toBeTruthy();
    expect(screen.getByRole("list", { name: "1 of 5 done" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Logo and colour/ }).getAttribute("href")).toBe("/core/settings/brand");
    expect(screen.getByText("Your people").closest("li")?.getAttribute("aria-current")).toBe("step");
    expect(screen.getByRole("heading", { name: "Bring your people in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose the spreadsheet" })).toBeTruthy();
    expect(screen.getByText("1 person")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Template" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Build by hand" }).getAttribute("href")).toBe("/core/organization");
    expect(screen.queryByText("Nothing needs you")).toBeNull();
  });

  it("never reads the guide for someone who doesn't run the company", () => {
    mocks.work = { modules: ready, items: [] };
    render(<FusionHome />);
    expect(mocks.guideEnabled.every((enabled) => !enabled)).toBe(true);
    expect(screen.queryByText(/^Set up /)).toBeNull();
  });

  it("shows the person's year: a draft plan with who approves it", async () => {
    mocks.work = { modules: ready, items: [] };
    mocks.summary = {
      employeeId: "e", displayName: "Nour Ben Ali", jobTitle: null, orgUnitName: null, stableEmployeeKey: null, relation: "Self",
      currentCycle: {
        cycleId: "c", cycleName: "FY2027 Cycle", cycleState: "Active", phase: "Planning", isParticipant: true, planId: "p",
        planStatus: "Draft", overallProgress: null, planHref: "/performance/goals",
        objectives: [
          { objectiveId: "o1", number: 1, title: "A", alignedTo: null, weight: 40, progress: null, href: "#", status: null },
          { objectiveId: "o2", number: 2, title: "B", alignedTo: null, weight: 30, progress: null, href: "#", status: null },
        ],
        reviewerName: "Mariam Gharbi", weightTotal: 70, lastUpdateAt: null,
      },
      reviews: null, development: null, praise: null, feedback: null, oneOnOne: null,
    } as unknown as PersonPerformanceSummaryDto;
    render(<FusionHome />);
    expect(await screen.findByText("Your plan is a draft")).toBeTruthy();
    expect(screen.getByText("Mariam Gharbi approves it")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Continue your plan" }).getAttribute("href")).toBe("/performance/goals");
  });

  it("shows a year with no plan yet as the cycle, who approves, and the way to write it", async () => {
    mocks.work = { modules: ready, items: [] };
    mocks.summary = {
      employeeId: "e", displayName: "Nour Ben Ali", jobTitle: null, orgUnitName: null, stableEmployeeKey: null, relation: "Self",
      currentCycle: { cycleId: "c", cycleName: "FY2027 Cycle", cycleState: "Active", phase: "Review", isParticipant: true,
        planId: null, planStatus: "NotStarted", overallProgress: null, planHref: null, objectives: [], reviewerName: "Sami Ben Youssef",
        weightTotal: null, lastUpdateAt: null },
      reviews: null, development: null, praise: null, feedback: null, oneOnOne: null,
    } as unknown as PersonPerformanceSummaryDto;
    render(<FusionHome />);
    expect(await screen.findByText("No plan yet")).toBeTruthy();
    expect(screen.getByText("Your year · FY2027 Cycle")).toBeTruthy();
    expect(screen.getByText("Sami Ben Youssef approves it")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Write your plan" }).getAttribute("href")).toBe("/performance/goals");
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
    expect(screen.getByText("2.6 now · 6 → 2 %")).toBeTruthy();
    expect(screen.getByText("At risk")).toBeTruthy();
    expect(screen.getByText("58% done")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Update a goal" }).getAttribute("href")).toBe("/performance/goals?cycle=c&objective=o2&mode=record");
  });

  it("shows no year for someone outside the current cycle", async () => {
    mocks.work = { modules: ready, items: [] };
    mocks.summary = {
      employeeId: "e", displayName: "Nour Ben Ali", jobTitle: null, orgUnitName: null, stableEmployeeKey: null, relation: "Self",
      currentCycle: { cycleId: "c", cycleName: "FY2027 Cycle", cycleState: "Active", phase: "Planning", isParticipant: false,
        planId: null, planStatus: null, overallProgress: null, planHref: null, objectives: [] },
      reviews: null, development: null, praise: null, feedback: null, oneOnOne: null,
    } as unknown as PersonPerformanceSummaryDto;
    render(<FusionHome />);
    await screen.findByRole("heading", { name: "Around Carthage Digital Group" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("heading", { name: "Your year" })).toBeNull();
  });

  it("keeps Performance's work when Core HR fails, and says so in one line", () => {
    mocks.work = {
      modules: [{ key: "core", label: "Core HR", status: "error" }, ready[1]!],
      items: [{ id: "a", module: "performance", kind: "plan-write", title: "Write your plan", dueOn: "2099-01-02", href: "/performance/goals" }],
    };
    render(<FusionHome />);
    expect(screen.getByText("Write your plan")).toBeTruthy();
    expect(screen.getByText("Core HR work couldn't be loaded")).toBeTruthy();
  });

  it("offers only the modules the person can enter and reads only their work", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"] };
    mocks.work = { modules: [ready[0]!], items: [] };
    render(<FusionHome />);
    expect(screen.queryByRole("link", { name: "Performance" })).toBeNull();
    expect(mocks.requested).toEqual(["core"]);
  });

  it("shows the company's week and its praise beside the work, each answered in place (D-114)", () => {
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
    expect(screen.getByRole("heading", { name: "Around Carthage Digital Group" })).toBeTruthy();
    expect(screen.getByText("Rania Sahli joins")).toBeTruthy();
    expect(screen.getByText("Tarek Ayari, 4 years")).toBeTruthy();
    expect(screen.getByText("Khaled Sassi is back")).toBeTruthy();
    expect(screen.getByText(/after 3 weeks off$/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Welcome Rania Sahli with praise" }).getAttribute("href")).toBe("/performance/feedback?tab=praise&compose=praise&to=rs");
    expect(screen.getByRole("link", { name: "Congratulate Tarek Ayari with praise" }).textContent).toBe("Congrats");
    expect(screen.getByRole("link", { name: "Say hi to Khaled Sassi with praise" })).toBeTruthy();
    expect(screen.getByText("Ownership")).toBeTruthy();
    for (const link of screen.getAllByRole("link", { name: "Give praise" })) expect(link.getAttribute("href")).toBe("/performance/feedback?tab=praise&compose=praise");
    expect(screen.getByText("To you")).toBeTruthy();
    screen.getByRole("button", { name: "Celebrate, 1" }).click();
    expect(mocks.react).toHaveBeenCalledWith({ praiseId: "p1", kind: "Celebrate", add: true });
  });

  it("keeps the work when praise fails, with one quiet line", () => {
    mocks.work = { modules: ready, items: [{ id: "a", module: "performance", kind: "plan-write", title: "Write your plan", dueOn: "2099-01-02", href: "/performance/goals" }] };
    mocks.praise = { data: undefined, error: new Error("down") };
    render(<FusionHome />);
    expect(screen.getByText("Write your plan")).toBeTruthy();
    expect(screen.getByText("Praise couldn't be loaded")).toBeTruthy();
  });

  it("gives an ordinary Core HR joiner their first week with their manager, and the company's week without answers, without Performance", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"] };
    mocks.welcome = welcomeOf({ startedOn: new Date().toISOString().slice(0, 10) }, { employeeKey: "E-MG", displayName: "Mariam Gharbi", jobTitle: "VP, Product", photoUrl: null });
    mocks.work = { modules: [ready[0]!], items: [] };
    mocks.around = [{ kind: "Joins", date: "2099-01-05", employeeId: "rs", employeeKey: "E-RS", displayName: "Rania Sahli", jobTitle: null, photoUrl: null, years: null, daysOff: null }];
    render(<FusionHome />);
    expect(screen.getByText("Your first week")).toBeTruthy();
    expect(screen.getByText("Mariam Gharbi")).toBeTruthy();
    expect(screen.getByText("Your manager")).toBeTruthy();
    expect(screen.queryByText("Your plan for the year")).toBeNull();
    expect(screen.getByText("Rania Sahli joins")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /with praise/ })).toBeNull();
  });

  it("keeps a long-time person off the first week the day they put the welcome off", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"] };
    mocks.guidance = { ...mocks.guidance, tours: { "core.welcome": { state: "closed", at: new Date().toISOString() } } };
    mocks.work = { modules: [ready[0]!], items: [] };
    render(<FusionHome />);
    expect(screen.queryByText("Your first week")).toBeNull();
    expect(screen.queryByText("New")).toBeNull();
    expect(screen.queryByText(/your \d+\w+ day/)).toBeNull();
  });

  it("gives HR the next 30 days on one line, then Needs you, with Add a person beside Give praise (D-149)", () => {
    mocks.user = { ...employee, effectivePermissions: [...employee.effectivePermissions, grant("core.employee.manage", "Tenant")] };
    mocks.work = { modules: ready, items: [] };
    render(<FusionHome />);
    expect(screen.getByRole("heading", { name: "The next 30 days" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Add a person" }).getAttribute("href")).toBe("/core/people/add");
    expect(screen.queryByRole("region", { name: "This week" })).toBeNull();
  });

  it("gives a manager their people on the org chart, with their own work still in Needs you (D-150)", () => {
    mocks.user = { ...employee, effectivePermissions: [...employee.effectivePermissions, grant("core.team.view", "DirectReports" as "Self")] };
    mocks.work = { modules: ready, items: [{ id: "a", module: "performance", kind: "self-assessment", title: "Complete your self-assessment", href: "/performance/reviews/1" }] };
    render(<FusionHome />);
    expect(screen.getByRole("button", { name: /Rim Bouaziz/ })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Book a 1:1" })[0]!.getAttribute("href")).toBe("/performance/one-on-ones");
    expect(screen.getByRole("region", { name: "Needs you" }).textContent).toContain("Complete your self-assessment");
    expect(screen.getByRole("region", { name: "This week" })).toBeTruthy();
  });

  it("opens on the welcome in the greeting's place until it's finished or put off, and Not now keeps it off", () => {
    mocks.guidance = { ...mocks.guidance, tours: {} };
    mocks.work = { modules: ready, items: [] };
    const view = render(<FusionHome />);
    expect(screen.getByRole("heading", { name: "Welcome to Fusion, Nour" })).toBeTruthy();
    expect(screen.queryByText(/^Good (morning|afternoon|evening)/)).toBeNull();
    screen.getByRole("button", { name: "Not now" }).click();
    const change = mocks.update.mock.calls[0]![0] as (current: Guidance) => Guidance;
    expect(change(mocks.guidance).tours["core.welcome"]?.state).toBe("closed");
    view.unmount();
    mocks.guidance = { ...mocks.guidance, toursOff: true };
    render(<FusionHome />);
    expect(screen.queryByRole("heading", { name: "Welcome to Fusion, Nour" })).toBeNull();
  });

  it("has no praise and asks for none without Performance", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"] };
    mocks.work = { modules: [ready[0]!], items: [] };
    render(<FusionHome />);
    expect(mocks.praiseEnabled.every((enabled) => !enabled)).toBe(true);
    expect(screen.queryByRole("link", { name: "Give praise" })).toBeNull();
  });

  it("lists the person's modules with their pages and waiting work in the sidebar, Home first", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR", "Performance", "Learning"] };
    mocks.work = { modules: ready, items: [] };
    render(<FusionHome />);
    const nav = screen.getByRole("complementary", { name: "Fusion navigation" });
    const links = Array.from(nav.querySelectorAll("a")).map((link) => [link.textContent, link.getAttribute("href")]);
    expect(links).toEqual([
      ["Home", "/"],
      ["Core HR", "/core"],
      ["People", "/core/people"],
      ["Performance", "/performance"],
      ["Year", "/performance"],
      ["Learning", "/learning"],
    ]);
    expect(nav.textContent).toContain("Carthage Digital Group");
  });
});
