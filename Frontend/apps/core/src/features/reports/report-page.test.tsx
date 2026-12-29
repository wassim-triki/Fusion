import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ReportPage } from "./report-page";

const run = (over: object = {}) => ({
  periods: [{ from: "2026-01-01", to: "2026-01-01" }],
  series: [{ key: "Engineering", label: "Engineering", values: [2], change: 0 }],
  totals: [2], fields: [], people: [], unit: "people", chosenPeople: [], focus: 0, bands: null, roles: null, small: [],
  ...over,
});
const state = vi.hoisted(() => ({ build: false, see: true, share: vi.fn(), save: vi.fn(), push: vi.fn(), list: [] as unknown[], held: undefined as unknown }));
vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: state.push }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("@repo/auth", () => ({
  PageRefusal: () => <h1>Refused</h1>,
  useAuth: () => ({ user: {}, isLoading: false }),
  canViewCoreReports: () => state.see,
  canBuildCoreReports: () => state.build,
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<object>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
}));
vi.mock("@repo/api", async (original) => ({
  ...(await original<object>()),
  createPlatformApiClient: () => ({}),
  createCoreReportsApi: () => ({ share: state.share, save: state.save }),
}));
vi.mock("@repo/api/query", () => ({
  usePhotoByKey: () => null,
  useApiQuery: (key: unknown[], _fetch: unknown, options?: { enabled?: boolean }) => ({
    data:
      options?.enabled === false ? undefined
      : key[1] === "fields" ? [
          { key: "division", label: "Division", kind: "choice" },
          { key: "name", label: "Name", kind: "person" },
          { key: "first-day", label: "First day", kind: "date" },
          { key: "tenure", label: "Time here", kind: "number" },
          { key: "rating", label: "Rating FY2027", kind: "choice" },
        ]
      : key[1] === "list" ? state.list
      : key[1] === "roles" ? [{ id: "managers", name: "Managers" }]
      : key[1] === "saved" ? {
          id: "own", name: "Engineering", canEdit: true, roleIds: [],
          definition: { measure: "headcount", groupBy: "division", mode: "date", from: "2026-01-01", to: "2026-01-01", interval: "year", fields: [], filters: [] },
        }
      : key[1] === "answers" ? {
          headcount: run({ periods: [{ from: "2025-01-01", to: "2025-12-31" }, { from: "2026-01-01", to: "2026-03-01" }], totals: [266, 250] }),
          flows: run({ periods: [{ from: "2025-01-01", to: "2025-12-31" }, { from: "2026-01-01", to: "2026-03-01" }], series: [
            { key: "Engineering · joiners", label: "Engineering · joiners", values: [3, 0], change: 0 },
            { key: "Engineering · leavers", label: "Engineering · leavers", values: [18, 4], change: 0 }], totals: [21, 4] }),
          turnover: run({ periods: [{ from: "2024-01-01", to: "2024-12-31" }, { from: "2025-01-01", to: "2025-12-31" }], totals: [8.4, 6.9], unit: "percent" }),
          tenure: run({ totals: [5.5], bands: [0, 0, 106, 108, 36], unit: "years" }),
          openRoles: run({ roles: [{ id: "r1", job: "Site Engineer", department: "Buildings", place: "Sfax", managerKey: null, managerName: "Fatma Dhieb", from: "2027-01-11" }] }),
        }
      : key[1] === "run" ? { definition: state.held ?? key[2], run: run() }
      : run(),
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.save.mockReset();
  state.share.mockReset();
  state.build = false;
  state.see = true;
  state.list = [];
  state.held = undefined;
});

describe("Reports", () => {
  it("saves a question as a named report for only its builder", async () => {
    state.build = true;
    state.save.mockImplementation(async (name, definition) => ({ id: "copy", name, definition, canEdit: true, roleIds: [] }));
    render(<ReportPage reportId="headcount" />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My headcount" } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save for only you" }));
    await waitFor(() => expect(state.save).toHaveBeenCalledWith("My headcount", expect.objectContaining({ measure: "headcount" })));
    expect(state.share).not.toHaveBeenCalled();
  });

  it("shows nothing of a report without Reports access", () => {
    state.see = false;
    render(<ReportPage reportId="headcount" />);
    expect(screen.queryByRole("button", { name: "Export" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
