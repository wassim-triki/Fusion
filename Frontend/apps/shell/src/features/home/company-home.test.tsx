import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen, fireEvent } from "@testing-library/react";
import type { MyWelcomeDto } from "@repo/api";
import { renderWithIntl } from "@/test/intl";
import { FirstWeekLead } from "./home-cards";

const welcome = (): MyWelcomeDto => ({
  message: null,
  me: { employeeKey: "E-LB", displayName: "Leila Baccouche", jobTitle: null, unit: null, parentUnit: null, place: null, startedOn: "2022-06-16", photoUrl: null, hasAbout: false },
  manager: { employeeKey: "E-MG", displayName: "Mariam Gharbi", jobTitle: "VP, Product", photoUrl: null },
  managerUnit: "Product",
  managersManager: null,
  teammates: [
    { employeeKey: "E-AB", displayName: "Aicha Bouazizi", jobTitle: "QA Automation Engineer", photoUrl: null },
    { employeeKey: "E-YT", displayName: "Yasmine Trabelsi", jobTitle: "Product Manager", photoUrl: null },
  ],
  teammateCount: 3,
  reports: [],
  reportCount: 0,
});
const mocks = vi.hoisted(() => ({
  welcome: { data: undefined as MyWelcomeDto | undefined, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  planRead: vi.fn(),
  week: { data: { workingDays: [1, 2, 3, 4, 5] }, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  people: true,
  year: null as Record<string, unknown> | null,
}));
vi.mock("@repo/api/query", () => ({
  useCompanyWorkWeek: () => mocks.week,
  usePhoto: () => null,
  useApiQuery: () => ({ data: [], isLoading: false, error: null }),
  useTenantSummary: () => ({ data: { name: "Carthage", language: "en", timeZone: "Africa/Tunis" }, isLoading: false }),
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("./your-year", () => ({ useMyYear: () => ({ data: mocks.year ? { currentCycle: mocks.year } : undefined }) }));
vi.mock("@repo/auth", () => ({ resolveFusionAttentionModules: () => ["core", "performance"], PageFailure: ({ title, onRetry }: { title: string; onRetry: () => void }) => <div>{title}<button onClick={onRetry}>Try again</button></div>, useAuth: () => ({ user: { employeeId: "me" } }), canAccessCorePeople: () => mocks.people }));
beforeEach(() => {
  mocks.welcome.data = welcome(); mocks.welcome.error = null; mocks.welcome.isLoading = false; mocks.planRead.mockClear(); mocks.people = true; mocks.year = null;
  mocks.week.error = null; mocks.week.isLoading = false; mocks.welcome.refetch.mockClear(); mocks.week.refetch.mockClear();
});
afterEach(cleanup);

const upcoming = (items: Array<{ kind: string; title: string; date: string; at?: string; href: string }> = []) =>
  ({ items: items.map((item, i) => ({ id: `m${i}`, module: "performance", ...item })), modules: [{ key: "performance", label: "Performance", status: "ready" }] }) as never;
const card = (moments = upcoming(), planRead = false) => (
  <FirstWeekLead welcome={mocks.welcome} upcoming={moments} welcomedAt={null} planRead={planRead} onPlanRead={mocks.planRead} />
);

it("lists the first week's steps in order: the first open one says its action, the others open their spot", () => {
  renderWithIntl(card());
  expect(screen.getByText("Join Carthage on Fusion")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Add a photo" }).getAttribute("href")).toBe("/core/profile?tour=core.first-week.photo");
  expect(screen.getByRole("link", { name: /· Write$/ }).getAttribute("href")).toBe("/core/profile?tour=core.first-week.about");
  expect(screen.getByText("Your first 1:1 with Mariam")).toBeTruthy();
  expect(screen.getByRole("link", { name: /· Book a 1:1$/ }).getAttribute("href")).toBe("/performance/one-on-ones");
  expect(screen.getByText("1 of 4")).toBeTruthy();
});
it("ticks what Fusion sees done: a photo, the About, a booked 1:1, the approved plan once opened", () => {
  mocks.welcome.data = { ...welcome(), me: { ...welcome().me, photoUrl: "/p.webp", hasAbout: true } };
  mocks.year = { isParticipant: true, cycleName: "FY2027", planStatus: "Approved", planHref: "/performance/goals?tab=you", reviewerName: "Mariam Gharbi", planSince: "2026-06-08" };
  const booked = upcoming([{ kind: "one-on-one", title: "1:1 with Mariam", date: "2026-11-17", at: "2026-11-17T09:00:00Z", href: "/performance/one-on-ones/s1" }]);
  const view = renderWithIntl(card(booked));
  expect(screen.queryByRole("link", { name: "Add a photo" })).toBeNull();
  expect(screen.getAllByText("Your team sees it now")).toHaveLength(2);
  expect(screen.getByText(/^Booked for Tuesday 17 November/)).toBeTruthy();
  expect(screen.getByText("Read your FY2027 plan")).toBeTruthy();
  expect(screen.getByText("Approved by Mariam, 8 Jun")).toBeTruthy();
  expect(screen.getByText("4 of 5")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("link", { name: "Open" }).at(-1)!);
  expect(mocks.planRead).toHaveBeenCalledOnce();
  view.rerender(card(booked, true));
  expect(screen.getByText("5 of 5")).toBeTruthy();
});
