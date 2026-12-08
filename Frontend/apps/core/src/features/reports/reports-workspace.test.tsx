import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { askedDefinition, defaultDefinition, ReportsWorkspace } from "./reports-workspace";
import type { ReportFieldDto } from "@repo/api";

const state = vi.hoisted(() => ({
  build: false,
  see: true,
  unit: "people",
  manySeries: false,
  runLoading: false,
  runError: false,
  manyRun: {
    periods: [{ from: "2026-01-01", to: "2026-01-01" }],
    series: Array.from({ length: 12 }, (_, i) => ({ key: `group-${i + 1}`, label: `Group ${i + 1}`, values: [1], change: 0 })),
    totals: [12], fields: [], people: [], unit: "people", chosenPeople: [],
  },
  options: {
    division: [{ value: "Engineering", label: "Engineering", detail: null }, { value: "Sales", label: "Sales", detail: null }],
    name: [{ value: "person-1", label: "Pat Lee", detail: "Engineer" }, { value: "person-2", label: "Pat Lee", detail: "Manager" }],
  } as Record<string, { value: string; label: string; detail: string | null }[]>,
  searches: [] as unknown[][],
  share: vi.fn(),
  save: vi.fn(),
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: state.push }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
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
  useApiQuery: (
    key: string[],
    _fetch: unknown,
    options?: { enabled?: boolean }
  ) => {
    if (key[1] === "options" && options?.enabled !== false) state.searches.push(key);
    return {
    data:
      options?.enabled === false || (key[1] === "run" && (state.runLoading || state.runError))
        ? undefined
        : key[1] === "options"
          ? { options: (state.options[String(key[8])] ?? []).filter((o: { label: string }) => o.label.toLowerCase().includes(String(key[9]).toLowerCase())), total: 2 }
        : key[1] === "fields"
          ? [
              { key: "division", label: "Division", kind: "choice" },
              { key: "name", label: "Name", kind: "person" },
              { key: "first-day", label: "First day", kind: "date" },
              { key: "tenure", label: "Time with the company", kind: "number" },
            ]
          : key[1] === "list"
            ? []
            : key[1] === "roles"
              ? [{ id: "managers", name: "Managers" }]
              : key[1] === "saved"
                ? {
                    id: "own",
                    name: "Engineering",
                    canEdit: true,
                    roleIds: [],
                    definition: {
                      measure: "headcount",
                      groupBy: "division",
                      mode: "date",
                      from: "2026-01-01",
                      to: "2026-01-01",
                      interval: "year",
                      fields: [],
                      filters: [],
                    },
                  }
                : state.manySeries ? state.manyRun : {
                    periods: [{ from: "2026-01-01", to: "2026-01-01" }],
                    series: [
                      {
                        key: "Engineering",
                        label: "Engineering",
                        values: [2],
                        change: 0,
                      },
                    ],
                    totals: [2],
                    fields: [],
                    people: [],
                    unit: state.unit,
                    chosenPeople: [],
                  },
    isLoading: key[1] === "run" && state.runLoading,
    isFetching: key[1] === "run" && state.runLoading,
    error: key[1] === "run" && state.runError ? new Error("failed") : null,
    refetch: vi.fn(),
    };
  },
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.save.mockReset();
  state.share.mockReset();
  state.build = false;
  state.see = true;
  state.unit = "people";
  state.manySeries = false;
  state.runLoading = false;
  state.runError = false;
  state.searches = [];
});

describe("Reports", () => {
  it("defaults to available people columns without requesting restricted fields", () => {
    const available: ReportFieldDto[] = [
      { key: "name", label: "Name", kind: "person" },
      { key: "division", label: "Division", kind: "choice" },
      { key: "place", label: "Place", kind: "choice" },
    ];
    expect(defaultDefinition("headcount", "2026-01-01", available).fields).toEqual(["name", "division", "place"]);
    expect(defaultDefinition("open-roles", "2026-01-01", available).fields).toEqual([]);
  });
  it("opens with the split and day Ask Fusion asked about, only for fields the viewer has", () => {
    const available: ReportFieldDto[] = [{ key: "unit", label: "Unit", kind: "choice" }];
    const base = defaultDefinition("headcount", "2026-11-15", available);
    expect(askedDefinition(base, new URLSearchParams("groupBy=unit&on=2026-11-15"), available))
      .toMatchObject({ groupBy: "unit", mode: "date", from: "2026-11-15", to: "2026-11-15" });
    expect(askedDefinition(base, new URLSearchParams("groupBy=field:salary&on=soon"), available)).toEqual(base);
  });

  it("lets a See viewer run reports and export, with no build or sharing actions", () => {
    render(<ReportsWorkspace reportId="headcount" />);
    expect(
      screen.getByRole("heading", { name: "Headcount" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Share" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "New report" })
    ).not.toBeInTheDocument();
  });

  it("starts from a standard report and saves a named copy", async () => {
    state.build = true;
    state.save.mockImplementation(async (name, definition) => ({ id: "copy", name, definition, canEdit: true, roleIds: [] }));
    render(<ReportsWorkspace reportId="headcount" />);
    expect(screen.queryByRole("link", { name: /New report/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Headcount" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save as" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My headcount" } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save for only you" }));
    await waitFor(() => expect(state.save).toHaveBeenCalledWith("My headcount", expect.objectContaining({ measure: "headcount" })));
    expect(state.share).not.toHaveBeenCalled();
  });

  it("saves and shares a standard report in one flow", async () => {
    state.build = true;
    state.save.mockImplementation(async (name, definition) => ({
      id: "copy",
      name,
      definition,
      canEdit: true,
      roleIds: [],
    }));
    render(<ReportsWorkspace reportId="headcount" />);
    fireEvent.click(screen.getByRole("button", { name: "Save as" }));
    expect(screen.getByLabelText("Name")).toHaveValue("Headcount");
    fireEvent.click(await screen.findByRole("button", { name: "Managers" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Save for you and Managers" })
    );
    await waitFor(() =>
      expect(state.share).toHaveBeenCalledWith("copy", ["managers"])
    );
    expect(state.save).toHaveBeenCalledTimes(1);
  });

  it("saves changes to the existing report instead of creating a copy", async () => {
    state.build = true;
    state.save.mockImplementation(async (name, definition) => ({
      id: "own",
      name,
      definition,
      canEdit: true,
      roleIds: [],
    }));
    render(<ReportsWorkspace reportId="own" />);
    expect(screen.getByRole("button", { name: "Save as" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Choose columns" }));
    fireEvent.click(screen.getByLabelText("Name"));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.getByRole("button", { name: "More save options" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(state.save).toHaveBeenCalledWith(
        "Engineering",
        expect.objectContaining({ fields: ["name"] }),
        "own"
      )
    );
  });

  it("shows no report content without Reports access", () => {
    state.see = false;
    render(<ReportsWorkspace reportId="headcount" />);
    expect(
      screen.queryByRole("button", { name: "Export" })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
