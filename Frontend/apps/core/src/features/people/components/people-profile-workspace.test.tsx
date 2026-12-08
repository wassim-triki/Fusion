import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ApiError,
  type PeopleAccessStatusDto,
  type PeoplePersonalDto,
  type PeopleProfileDto,
  type PeopleTimelineDto,
} from "@repo/api";

const {
  mockPersonal,
  mockJobHistory,
  mockUpdatePersonal,
  mockSearchParams,
  mockProfile,
  mockAccess,
  mockTimeline,
  mockPush,
  mockUpdateWorkEmail,
  mockCanEnterPerformance,
  mockSummary,
} = vi.hoisted(() => ({
  mockCanEnterPerformance: vi.fn(() => true),
  mockSummary: vi.fn(),
  mockSearchParams: { current: new URLSearchParams() },
  mockProfile: vi.fn(),
  mockAccess: vi.fn(),
  mockTimeline: vi.fn(),
  mockPush: vi.fn(),
  mockUpdateWorkEmail: vi.fn(),
  mockPersonal: vi.fn(),
  mockJobHistory: vi.fn(),
  mockUpdatePersonal: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={typeof href === "string" ? href : String(href)} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams.current,
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/people/E-KEY-1",
}));

// The Access tab's roles read Identity and Core HR's catalogue; they're tested on their own.
vi.mock("@/features/settings/roles/person-roles", () => ({ PersonRoles: () => null }));

vi.mock("@repo/auth", () => ({
  useOrgChartAccess: () => ({ canSee: true, isLoading: false }),
  PageFailure: ({ back }: { back: { href: string; label: string } }) => <a href={back.href}>{back.label}</a>,
  useAuth: () => ({
    user: { id: "u1", employeeId: "viewer-1" },
    isAuthenticated: true,
    isLoading: false,
  }),
  canManageCoreEmployees: () => true,
  canManageCoreReporting: () => true,
  canViewWorkforceAccess: () => true,
  canManageWorkforceAccess: () => true,
  canAccessCoreTeam: () => true,
  canAccessCorePeople: () => true,
  canAccessCoreOrgChart: () => true,
  canEnterPerformance: () => mockCanEnterPerformance(),
}));

vi.mock("@tanstack/react-query", async (original) => ({ ...(await original<object>()), useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@repo/api/query", () => ({
  useApiQuery: () => mockSummary(),
  usePhoto: () => null,
  useTenantSummary: () => ({ data: { name: "Lumera" } }),
  useReactToPraise: () => ({ mutate: vi.fn(), isLoading: false }),
  useCompanyValues: () => ({ data: [] }),
  keepPreviousData: undefined,
}));

const mockDirectory = vi.fn(() => ({ data: undefined as unknown }));
vi.mock("../api/use-people-directory", () => ({
  useInvitationMutations: () => ({ send: { isLoading: false, mutateAsync: vi.fn() } }),
  usePeopleDirectory: () => mockDirectory(),
}));
vi.mock("../changes/use-changes", () => ({
  useChangeRights: () => ({ people: true, lines: true, seeComing: true }),
  useChangeMutations: () => ({ dottedLine: { isLoading: false, mutateAsync: vi.fn() } }),
  useCancelChange: () => ({ isLoading: false, mutateAsync: vi.fn() }),
  useChangeRequests: () => ({ data: [] }),
  useChangeRequest: () => ({ data: undefined }),
  useRequestDecisions: () => ({ approve: { isLoading: false }, decline: { isLoading: false }, withdraw: { isLoading: false, mutateAsync: vi.fn() } }),
}));

vi.mock("../api/use-people", () => ({
  // The record itself; the manager's record (for teammates) answers empty.
  usePeopleProfile: (key: string) =>
    key === "E-KEY-1" || key === "E-MISSING" ? mockProfile() : { data: undefined, isLoading: false, error: null },
  usePeople: () => ({ data: undefined, isLoading: false, error: null }),
  usePeopleAccessStatus: () => mockAccess(),
  usePeopleTimeline: () => mockTimeline(),
  usePeoplePersonal: () => mockPersonal(),
  usePeopleJobHistory: () => mockJobHistory(),
  useUpdatePeopleWorkEmail: () => mockUpdateWorkEmail(),
  useUpdatePeoplePersonal: () => mockUpdatePersonal(),
  useUpdatePeopleAbout: () => ({ isLoading: false, mutateAsync: vi.fn() }),
  usePeopleFields: () => ({ data: [], isLoading: false, error: null }),
  useUpdatePeopleField: () => ({ isLoading: false, mutateAsync: vi.fn() }),
  usePeopleDocuments: () => ({ data: { documents: [], canAdd: true }, isLoading: false, error: null, refetch: vi.fn() }),
  useDocumentMutations: () => ({ add: { isLoading: false, mutateAsync: vi.fn() }, remove: { isLoading: false, mutateAsync: vi.fn() }, open: vi.fn() }),
  usePhotoMutations: () => ({
    upload: { isLoading: false, mutateAsync: vi.fn() },
    remove: { isLoading: false, mutateAsync: vi.fn() },
  }),
}));

import PeopleProfileWorkspace from "./people-profile-workspace";

function profile(overrides: Partial<PeopleProfileDto> = {}): PeopleProfileDto {
  return {
    identity: {
      employeeKey: "E-KEY-1",
      employeeNumber: "E000123",
      displayName: "Ada Lovelace",
      firstName: "Ada",
      lastName: "Lovelace",
      preferredName: null,
      workEmail: "ada@ey-hr.com",
      phone: "+216 00 000 000",

      employeeId: "employee-1",
      photoUrl: null,
    },
    employment: {
      state: "Active",
      start: "2022-03-01T00:00:00Z",
      end: null,
      employmentType: "Full-time",
    },
    work: {
      orgUnitId: "ORG-1",
      jobTitle: "Principal Engineer",
      organizationName: "Platform",
      organizationPath: "Group / Technology / Platform",
      location: "Tunis",
      effectiveFrom: "2022-03-01T00:00:00Z",
      isHistorical: false,
    },
    primaryManager: {
      employeeKey: "E-KEY-9",
      displayName: "Grace Hopper",
      employeeNumber: "E000001",
    },
    directReportCount: 1,
    directReports: [
      {
        employeeKey: "E-KEY-3",
        displayName: "Alan Turing",
        employeeNumber: "E000456",
        jobTitle: "Analyst",
      },
    ],
    completeness: "Complete",
    version: 1,
    viewedDate: "2026-08-18T00:00:00Z",
    isAsOf: false,
    comingUp: [],
    dottedLineManagers: [],
    ...overrides,
  };
}

function q(over: Record<string, unknown>) {
  return {
    data: undefined,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    ...over,
  };
}

function access(
  over: Partial<PeopleAccessStatusDto> = {}
): PeopleAccessStatusDto {
  return { state: "Active", label: "Active", detail: "Employee access", ...over };
}

function timeline(over: Partial<PeopleTimelineDto> = {}): PeopleTimelineDto {
  return { upcoming: [], timeline: [], ...over };
}

function personal(over: Partial<PeoplePersonalDto> = {}): PeoplePersonalDto {
  return {
    employeeKey: "E-KEY-1",
    access: "Contact",
    canEdit: false,
    firstName: "Ada",
    lastName: "Lovelace",
    preferredName: "Ada L.",
    mobile: "+216 22 418 907",
    personalEmail: null,
    homeAddress: null,
    dateOfBirth: null,
    emergencyContacts: null,
    version: 7,
    ...over,
  };
}

function full(over: Partial<PeoplePersonalDto> = {}): PeoplePersonalDto {
  return personal({
    access: "Full",
    canEdit: true,
    personalEmail: "ada.home@example.test",
    homeAddress: { street: "14 Rue Ibn Khaldoun", city: "Ariana", postalCode: "2080", country: "Tunisia" },
    dateOfBirth: "1996-08-19",
    emergencyContacts: [{ name: "Karim Lovelace", relationship: "Brother", phone: "+216 98 552 310" }],
    ...over,
  });
}

beforeEach(() => {
  mockSearchParams.current = new URLSearchParams();
  mockSummary.mockReturnValue({ data: undefined, error: null, isLoading: true, refetch: vi.fn() });
  mockPersonal.mockReturnValue(q({ data: personal() }));
  mockJobHistory.mockReturnValue(
    q({
      data: {
        rows: [
          { effectiveDate: "2024-01-01", jobTitle: "Principal Engineer", orgUnitId: "ORG-1", unitName: "Platform", location: "Tunis",
            manager: { employeeKey: "E-KEY-9", displayName: "Grace Hopper", employeeNumber: "E000001" }, isCurrent: true },
          { effectiveDate: "2022-03-01", jobTitle: "Senior Engineer", orgUnitId: "ORG-1", unitName: "Platform", location: "Tunis",
            manager: null, isCurrent: false },
        ],
      },
    })
  );
  mockUpdatePersonal.mockReturnValue({ isLoading: false, mutateAsync: vi.fn().mockResolvedValue(full()) });
  mockProfile.mockReset();
  mockAccess.mockReset();
  mockTimeline.mockReset();
  mockPush.mockReset();
  mockUpdateWorkEmail.mockReset();
  mockAccess.mockReturnValue(q({ data: access() }));
  mockTimeline.mockReturnValue(q({ data: timeline() }));
  mockUpdateWorkEmail.mockReturnValue({
    isLoading: false,
    mutateAsync: vi.fn(),
  });
});

const tab = (name: string) => {
  mockSearchParams.current = new URLSearchParams(`tab=${name}`);
};

describe("PeopleProfileWorkspace", () => {
  it("leaves Job information out when the server refuses it", () => {
    tab("job");
    mockProfile.mockReturnValue(q({ data: profile() }));
    mockJobHistory.mockReturnValue(q({ error: new ApiError(403, "Forbidden", ["Forbidden"], null) }));
    render(<PeopleProfileWorkspace employeeKey="E-KEY-1" />);
    expect(screen.queryByRole("heading", { name: "Job information" })).not.toBeInTheDocument();
  });

  it("gives a colleague outside the branch the Overview and Performance only", () => {
    tab("job");
    mockProfile.mockReturnValue(q({ data: profile() }));
    mockPersonal.mockReturnValue(q({ data: personal({ access: "Directory", mobile: null }) }));
    render(<PeopleProfileWorkspace employeeKey="E-KEY-1" />);
    expect(screen.getByRole("navigation", { name: "Profile sections" })).toHaveTextContent("OverviewPerformanceAccess");
    // A tab they don't have opens on Overview.
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Personal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Documents" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Job information" })).not.toBeInTheDocument();
  });

  it("shows a colleague the person's team from the directory, and only names and jobs", () => {
    mockProfile.mockReturnValue(q({ data: { ...profile(), directReportCount: 0, directReports: [] } }));
    mockPersonal.mockReturnValue(q({ data: personal({ access: "Directory", mobile: null }) }));
    mockDirectory.mockReturnValue({ data: { people: [
      { employeeKey: "E-KEY-1", displayName: "Ada Lovelace", jobTitle: "Engineer", photoUrl: null, manager: { employeeKey: "E-KEY-9" } },
      { employeeKey: "E-KEY-5", displayName: "Alan Turing", jobTitle: "Analyst", photoUrl: null, manager: { employeeKey: "E-KEY-9" } },
      { employeeKey: "E-KEY-6", displayName: "Someone Else", jobTitle: "Other", photoUrl: null, manager: { employeeKey: "E-KEY-2" } },
    ] } });
    render(<PeopleProfileWorkspace employeeKey="E-KEY-1" />);
    expect(screen.getAllByText("Alan Turing").length).toBeGreaterThan(0);
    expect(screen.queryByText("Someone Else")).not.toBeInTheDocument();
    mockDirectory.mockReturnValue({ data: undefined });
  });

  it("leaves Documents to whoever sees all personal details", () => {
    mockProfile.mockReturnValue(q({ data: profile() }));
    render(<PeopleProfileWorkspace employeeKey="E-KEY-1" />);
    expect(screen.getByRole("navigation", { name: "Profile sections" })).toHaveTextContent("OverviewJobPersonalPerformanceAccess");
    expect(screen.queryByRole("link", { name: "Documents" })).not.toBeInTheDocument();
  });

  describe("Personal tab", () => {
    it("shows a branch manager the mobile and nothing private", () => {
      tab("personal");
      mockProfile.mockReturnValue(q({ data: profile() }));
      render(<PeopleProfileWorkspace employeeKey="E-KEY-1" />);
      expect(screen.getByText("+216 22 418 907")).toBeInTheDocument();
      expect(screen.getByText("Ada L.")).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Home address" })).not.toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Emergency contacts" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Edit (?!work email)/ })).not.toBeInTheDocument();
    });

    it("lets HR edit a section in place and saves the whole tab against the version read", async () => {
      tab("personal");
      mockProfile.mockReturnValue(q({ data: profile() }));
      mockPersonal.mockReturnValue(q({ data: full() }));
      const mutateAsync = vi.fn().mockResolvedValue(full());
      mockUpdatePersonal.mockReturnValue({ isLoading: false, mutateAsync });
      render(<PeopleProfileWorkspace employeeKey="E-KEY-1" />);

      expect(screen.getByText("Karim Lovelace")).toBeInTheDocument();
      expect(screen.getByText(/, Tunisia$/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Edit Contact" }));
      const mobile = screen.getByRole("textbox", { name: "Mobile" });
      await userEvent.clear(mobile);
      await userEvent.type(mobile, "+216 50 000 111");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(mutateAsync).toHaveBeenCalledWith({
        expectedVersion: 7,
        request: expect.objectContaining({
          mobile: "+216 50 000 111",
          personalEmail: "ada.home@example.test",
          dateOfBirth: "1996-08-19",
          emergencyContacts: [{ name: "Karim Lovelace", relationship: "Brother", phone: "+216 98 552 310" }],
        }),
      });
    });
  });

  it("renders a non-disclosing not-found state for unknown or cross-tenant keys", () => {
    mockProfile.mockReturnValue(q({ error: new Error("not found") }));
    render(<PeopleProfileWorkspace employeeKey="E-MISSING" />);
    expect(screen.getByRole("link", { name: "People" })).toHaveAttribute("href", "/core/people");
    expect(screen.queryByText("E-MISSING")).toBeNull();
  });

  describe("Performance tab", () => {
    beforeEach(() => {
      mockCanEnterPerformance.mockReturnValue(true);
      mockProfile.mockReturnValue(q({ data: profile() }));
      mockSummary.mockReturnValue({ data: undefined, error: null, isLoading: true, refetch: vi.fn() });
    });

    it("is absent when the tenant or viewer has no Performance", () => {
      mockCanEnterPerformance.mockReturnValue(false);
      tab("performance");
      render(<PeopleProfileWorkspace employeeKey="E-KEY-1" />);
      expect(screen.queryByRole("link", { name: "Performance" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    });
  });
});
