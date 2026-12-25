import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReportFieldDto } from "@repo/api";
import { ReportPage } from "./report-page";
import { ReportsHome } from "./reports-home";
import { askedDefinition, defaultDefinition, openingFocus } from "./report-questions";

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
  it("opens each question with its own columns, only those the viewer has", () => {
    const available: ReportFieldDto[] = [
      { key: "name", label: "Name", kind: "person" },
      { key: "division", label: "Division", kind: "choice" },
      { key: "place", label: "Place", kind: "choice" },
    ];
    expect(defaultDefinition("headcount", "2026-01-01", available).fields).toEqual(["name", "division", "place"]);
    expect(defaultDefinition("open-roles", "2026-01-01", available)).toMatchObject({ fields: [], groupBy: "place", mode: "date" });
    // Who joined and left opens on the last whole year.
    expect(openingFocus(defaultDefinition("joiners-leavers", "2026-03-01", available))).toBe(6);
  });

  it("opens with the split and day Ask Fusion asked about, only for fields the viewer has", () => {
    const available: ReportFieldDto[] = [{ key: "unit", label: "Unit", kind: "choice" }];
    const base = defaultDefinition("headcount", "2026-11-15", available);
    expect(askedDefinition(base, new URLSearchParams("groupBy=unit&on=2026-11-15"), available)).toMatchObject({ groupBy: "unit", mode: "date", from: "2026-11-15", to: "2026-11-15" });
    expect(askedDefinition(base, new URLSearchParams("groupBy=field:salary&on=soon"), available)).toEqual(base);
  });

  it("answers the five questions on the front page and lists the saved reports with who sees them", () => {
    state.list = [{ id: "s1", name: "Who left in 2025", canEdit: true, measure: "joiners-leavers", groupBy: "division", shared: ["Managers"], mine: true, total: 18 }];
    render(<ReportsHome />);
    expect(screen.getByRole("link", { name: /How many people work here\?.*250.*16 fewer than at the end of 2025/ })).toHaveAttribute("href", "/insights/reports/headcount");
    expect(screen.getByRole("link", { name: /Who joined and left\?.*18.*left in 2025, and 3 joined/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /How many people leave\?.*6\.9%.*down from 8\.4%/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /How long do people stay\?.*5\.5 years.*36 people for 8 or more/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Which roles are open\?.*1 of them in Sfax/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Who left in 2025.*Visible to Managers.*18/ })).toHaveAttribute("href", "/insights/reports/s1");
  });

  it("lets a See viewer read the answer and export, with no save or sharing", () => {
    render(<ReportPage reportId="headcount" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^2 people worked here/);
    expect(screen.getByRole("button", { name: "Export" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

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

  it("saves and shares in one flow", async () => {
    state.build = true;
    state.save.mockImplementation(async (name, definition) => ({ id: "copy", name, definition, canEdit: true, roleIds: [] }));
    render(<ReportPage reportId="headcount" />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Heads" } });
    fireEvent.click(await screen.findByRole("button", { name: "Managers" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save for you and Managers" }));
    await waitFor(() => expect(state.share).toHaveBeenCalledWith("copy", ["managers"]));
    expect(state.save).toHaveBeenCalledTimes(1);
  });

  it("saves a column change to the owned report instead of a copy", async () => {
    state.build = true;
    state.save.mockImplementation(async (name, definition) => ({ id: "own", name, definition, canEdit: true, roleIds: [] }));
    render(<ReportPage reportId="own" />);
    expect(screen.getByRole("button", { name: "Save as" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Columns" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Name" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(state.save).toHaveBeenCalledWith("Engineering", expect.objectContaining({ fields: ["name"] }), "own"));
  });

  it("keeps the sentence of the answer it still shows while the next one loads", () => {
    const { unmount } = render(<ReportPage reportId="own" />);
    const before = screen.getByRole("heading", { level: 1 }).textContent;
    unmount();
    state.held = { measure: "headcount", groupBy: "division", mode: "date", from: "2026-01-01", to: "2026-01-01", interval: "year", fields: [], filters: [] };
    render(<ReportPage reportId="own" />);
    fireEvent.click(screen.getByRole("radio", { name: "Over time" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(before!);
  });

  it("shows nothing of a report without Reports access", () => {
    state.see = false;
    render(<ReportPage reportId="headcount" />);
    expect(screen.queryByRole("button", { name: "Export" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
