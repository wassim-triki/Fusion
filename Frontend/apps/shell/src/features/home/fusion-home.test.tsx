import type { Guidance, MyWelcomeDto } from "@repo/api";
import { render as baseRender, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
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
  guide: { pending: false, steps: [] as { key: string; done: boolean }[], doneCount: 0, open: null as string | null, people: 1 },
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
    mocks.guide = { pending: false, steps: [], doneCount: 0, open: null, people: 1 };
  });
  afterEach(() => cleanup());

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

  it("offers only the modules the person can enter and reads only their work", () => {
    mocks.user = { ...employee, moduleEntitlements: ["CoreHR"] };
    mocks.work = { modules: [ready[0]!], items: [] };
    render(<FusionHome />);
    expect(screen.queryByRole("link", { name: "Performance" })).toBeNull();
    expect(mocks.requested).toEqual(["core"]);
  });
});
