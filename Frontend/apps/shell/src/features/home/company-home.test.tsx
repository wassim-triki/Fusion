// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, fireEvent } from "@testing-library/react";
import type { MyManagerDto } from "@repo/api";
import { renderWithIntl } from "@/test/intl";
import { HomeFirstWeek } from "./home-cards";
import { CompanyCard } from "./setup-guide";

const manager = (): MyManagerDto => ({
  manager: { employeeKey: "E-MG", displayName: "Mariam Gharbi", jobTitle: "VP, Product", photoUrl: null, unit: "Product", place: "Tunis" },
  isFirstWeek: true,
  teammates: [
    { employeeKey: "E-AB", displayName: "Aicha Bouazizi", jobTitle: "QA Automation Engineer", photoUrl: null },
    { employeeKey: "E-YT", displayName: "Yasmine Trabelsi", jobTitle: "Product Manager", photoUrl: null },
  ],
  teammateCount: 3,
});
const mocks = vi.hoisted(() => ({
  manager: { data: undefined as MyManagerDto | undefined, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  week: { data: { workingDays: [1, 2, 3, 4, 5] }, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  people: true,
  year: null as Record<string, unknown> | null,
}));
vi.mock("@repo/api/query", () => ({
  useMyManager: () => mocks.manager,
  useCompanyWorkWeek: () => mocks.week,
  usePhoto: () => null,
  useApiQuery: () => ({ data: [], isLoading: false, error: null }),
  useTenantSummary: () => ({ data: { name: "Carthage", language: "en", timeZone: "Africa/Tunis" }, isLoading: false }),
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("./your-year", () => ({ useMyYear: () => ({ data: mocks.year ? { currentCycle: mocks.year } : undefined }) }));
vi.mock("@repo/auth", () => ({ resolveFusionAttentionModules: () => ["core", "performance"], PageFailure: ({ title, onRetry }: { title: string; onRetry: () => void }) => <div>{title}<button onClick={onRetry}>Try again</button></div>, useAuth: () => ({ user: { employeeId: "me" } }), canAccessCorePeople: () => mocks.people }));
const guide = { people: 100, faces: [{ key: "E-AK", name: "Amira Khelifi", photoUrl: null }] };
beforeEach(() => {
  mocks.manager.data = manager(); mocks.manager.error = null; mocks.manager.isLoading = false; mocks.people = true; mocks.year = null;
  mocks.week.error = null; mocks.week.isLoading = false; mocks.manager.refetch.mockClear(); mocks.week.refetch.mockClear();
});
afterEach(cleanup);

const upcoming = (items: Array<{ kind: string; title: string; date: string; at?: string; href: string }> = []) =>
  ({ items: items.map((item, i) => ({ id: `m${i}`, module: "performance", ...item })), modules: [{ key: "performance", label: "Performance", status: "ready" }] }) as never;
const card = (moments = upcoming()) => <HomeFirstWeek query={mocks.manager} upcoming={moments} />;

it("leads a joiner's first week with their manager and their team's faces, and hides after the first week", () => {
  const view = renderWithIntl(card());
  expect(screen.getByText("Mariam Gharbi").closest("a")?.getAttribute("href")).toBe("/core/people/E-MG");
  expect(screen.getByText("Product · Tunis")).toBeTruthy();
  expect(screen.getByText("Your team, 3 people")).toBeTruthy();
  expect(screen.getByText("Aicha").closest("a")?.getAttribute("href")).toBe("/core/people/E-AB");
  expect(screen.getByText("+1")).toBeTruthy();
  mocks.people = false; view.rerender(card());
  expect(screen.getByText("Mariam Gharbi").closest("a")).toBeNull();
  mocks.manager.data!.manager = null; view.rerender(card());
  expect(screen.getByText("No manager yet")).toBeTruthy();
  mocks.manager.data!.isFirstWeek = false; view.rerender(card());
  expect(screen.queryByText("Your first week")).toBeNull();
});
it("says whether the first 1:1 is booked and where the plan stands", () => {
  mocks.year = { isParticipant: true, cycleName: "FY2027", planStatus: "NotStarted", planHref: "/performance/goals?tab=you", reviewerName: "Mariam Gharbi" };
  const view = renderWithIntl(card());
  expect(screen.getByText("Your first 1:1 with Mariam")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Book it" }).getAttribute("href")).toBe("/performance/one-on-ones");
  expect(screen.getByText("Your goals for FY2027, to write")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Write your plan" }).getAttribute("href")).toBe("/performance/goals?tab=you");
  mocks.year = { ...mocks.year, planStatus: "Submitted" };
  view.rerender(card(upcoming([{ kind: "one-on-one", title: "1:1 with Mariam", date: "2026-11-17", at: "2026-11-17T09:00:00Z", href: "/performance/one-on-ones/s1" }])));
  expect(screen.getByText("1:1 with Mariam")).toBeTruthy();
  expect(screen.getByText(/^Booked for Tuesday 17 November/)).toBeTruthy();
  expect(screen.getByText("Sent to Mariam Gharbi")).toBeTruthy();
  mocks.year = { ...mocks.year, isParticipant: false }; view.rerender(card());
  expect(screen.queryByText("Your plan for the year")).toBeNull();
});
it("shows the first week loading and a retry after failure", () => {
  mocks.manager.data = undefined; mocks.manager.isLoading = true;
  const view = renderWithIntl(card()); expect(screen.getByLabelText("Loading your first week")).toBeTruthy();
  mocks.manager.isLoading = false; mocks.manager.error = new Error("offline"); view.rerender(card());
  expect(screen.getByText("Your first week didn't load")).toBeTruthy(); fireEvent.click(screen.getByRole("button", { name: "Try again" })); expect(mocks.manager.refetch).toHaveBeenCalledOnce();
});
it.each(["en", "fr", "ar"] as const)("sums the company up in one line with its people in %s", (locale) => {
  renderWithIntl(<><CompanyCard guide={guide} />{card()}</>, { locale });
  expect(screen.getByText("Mariam Gharbi")).toBeTruthy();
  expect(screen.getByText(/Tunis · /)).toBeTruthy();
  expect(screen.getByText(locale === "en" ? "100 people" : locale === "fr" ? "100 collaborateurs" : "100 شخص")).toBeTruthy();
});
it("shows work-week loading and retries a failed read", () => {
  mocks.week.isLoading = true; const view = renderWithIntl(<CompanyCard guide={guide} />); expect(screen.getByLabelText("Loading work week")).toBeTruthy();
  mocks.week.isLoading = false; mocks.week.error = new Error("offline"); view.rerender(<CompanyCard guide={guide} />);
  expect(screen.getByText("Work week did not load")).toBeTruthy(); fireEvent.click(screen.getByRole("button", { name: "Try again" })); expect(mocks.week.refetch).toHaveBeenCalledOnce();
});
