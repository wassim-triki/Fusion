// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FusionWorkItem, MyWelcomeDto, YearDto } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { HomeYearLead } from "./home-company";
import { PeersCorner, ReportsCorner } from "./home-band";

const m = vi.hoisted(() => ({ nudge: vi.fn(), people: true }));

const person = (employeeId: string, name: string, jobTitle: string) => ({
  employeeId,
  employeeKey: `E-${employeeId}`,
  name,
  jobTitle,
  photo: null,
  joinsOn: null,
  events: [],
  oneOnOneAt: null,
  attention: null,
  away: false,
});
vi.mock("@repo/api/photo", () => ({ usePersonPhoto: () => null }));
vi.mock("@repo/auth", () => ({ useAuth: () => ({ user: { employeeId: "me" } }), canAccessCorePeople: () => m.people }));
vi.mock("@repo/api/query", () => ({
  usePhoto: () => null,
  useTenantSummary: () => ({ data: { name: "Carthage" } }),
  useTeamBand: () => ({
    team: {
      isLoading: false,
      data: {
        manager: { displayName: "Amira Khelifi", jobTitle: "Chief Technology Officer", photoUrl: null },
        reportsTo: { displayName: "Sami Ben Youssef", jobTitle: "Chief Executive Officer", photoUrl: null },
        members: [{}, {}, {}],
      },
    },
    managerPhoto: null,
    perf: {
      year: {
        data: {
          people: [
            { employeeId: "fares", goals: [{ status: "OffTrack" }, { status: "OffTrack" }] },
            { employeeId: "salah", goals: [{ status: "OnTrack" }] },
            { employeeId: "tarek", goals: [] },
          ],
        },
      },
    },
    members: [
      person("fares", "Fares Lachheb", "Product Manager"),
      person("salah", "Salah Ben Hassine", "Security Analyst"),
      person("tarek", "Tarek Ayari", "UX Design Manager"),
    ],
  }),
}));

const view = (ui: ReactElement) =>
  render(
    <IntlTestProvider locale="en" messages={shellMessages.en}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
    </IntlTestProvider>
  );
const day = () => "Mon";
afterEach(cleanup);

describe("Home's band (D-148)", () => {
  it("puts an administrator under their manager with their reports, each with their one thing and opening them", () => {
    const work = [
      { id: "1", module: "performance", kind: "plan-decision", title: "Tarek sent their plan", href: "/p", subject: { displayName: "Tarek Ayari", employeeId: "tarek" } },
    ] as FusionWorkItem[];
    view(<ReportsCorner work={work} performance day={day} />);
    expect(screen.getByText("Sami Ben Youssef")).toBeTruthy();
    expect(screen.getByText("Amira Khelifi")).toBeTruthy();
    expect(screen.getByText("You")).toBeTruthy();
    const fares = screen.getByRole("link", { name: /Fares/ });
    expect(fares.getAttribute("href")).toBe("/core/people/E-fares");
    expect(fares.textContent).toContain("2 off track");
    expect(screen.getByRole("link", { name: /Salah/ }).textContent).toContain("All on track");
    expect(screen.getByRole("link", { name: /Tarek/ }).textContent).toContain("Plan to approve");
  });

  it("puts an employee beside the people who share their manager, with a teammate's anniversary this week", () => {
    const welcome = {
      me: { employeeKey: "E-LB", displayName: "Leila Baccouche", photoUrl: null },
      manager: { employeeKey: "E-HA", displayName: "Hela Ben Amor", jobTitle: "Lead", photoUrl: null },
      teammates: [
        { employeeKey: "E-MG", displayName: "Moncef Gharsalli", jobTitle: null, photoUrl: null },
        { employeeKey: "E-RG", displayName: "Rania Gharbi", jobTitle: null, photoUrl: null },
      ],
    } as unknown as MyWelcomeDto;
    const upcoming = {
      items: [{ id: "a", module: "core", kind: "anniversary", title: "Moncef Gharsalli: 3 years with us", context: "3 years", date: "2026-11-23", href: "/core/people/E-MG", subject: { displayName: "Moncef Gharsalli" } }],
      modules: [],
    } as never;
    const ui = (joiner: boolean) => <PeersCorner welcome={welcome} joiner={joiner} upcoming={upcoming} day={day} />;
    const rendered = view(ui(false));
    expect(screen.getByText("Your manager")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hela Ben Amor/ }).getAttribute("href")).toBe("/core/people/E-HA");
    expect(screen.getByRole("link", { name: /Moncef/ }).textContent).toContain("3 years Mon");
    expect(screen.queryByText("New")).toBeNull();
    rendered.rerender(
      <IntlTestProvider locale="en" messages={shellMessages.en}>
        <QueryClientProvider client={new QueryClient()}>{ui(true)}</QueryClientProvider>
      </IntlTestProvider>
    );
    expect(screen.getByText("New")).toBeTruthy();
  });

  it("leads the administrator's band with the year's line, the number to act on with its people, and Nudge them", async () => {
    const year = {
      cycleId: "c",
      name: "FY2027",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      today: "2026-07-01",
      state: "Active",
      phase: "Execution",
      scope: "Company",
      steps: [
        { phase: "Planning", start: "2026-01-01", end: "2026-01-31", estimated: false, state: "Done", count: 90, groups: [] },
        {
          phase: "Execution",
          start: "2026-02-01",
          end: "2026-12-31",
          estimated: false,
          state: "Current",
          count: 90,
          groups: [
            { standing: "updated", count: 52, people: [] },
            {
              standing: "earlier",
              count: 38,
              people: [{ employeeId: "a", name: "Aicha Bouazizi", unitName: "QA", standing: "earlier", since: null, employeeKey: null, reviewId: null, managerName: null, goalState: null, goalTitle: null, moreGoals: 0 }],
            },
          ],
        },
        { phase: "Review", start: "2026-12-01", end: "2026-12-31", estimated: true, state: "Ahead", count: 0, groups: [] },
      ],
    } as unknown as YearDto;
    m.nudge.mockResolvedValue({ nudged: 38, skipped: [] });
    view(<HomeYearLead year={year} nudge={m.nudge} />);
    expect(screen.getByRole("img", { name: "Execution, day 182 of 365" })).toBeTruthy();
    expect(screen.getByText("Today · day 182")).toBeTruthy();
    expect(screen.getByText("Plans approved")).toBeTruthy();
    expect(screen.getByText("Reviews open 1 Dec")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "38 people haven't updated a goal in 30 days" }));
    expect(await screen.findByText("Aicha Bouazizi")).toBeTruthy();
    expect(screen.getByText("and 37 more")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nudge them" }));
    await waitFor(() => expect(m.nudge).toHaveBeenCalledWith(["lastMonth", "earlier", "never"]));
    expect(await screen.findByText("38 reminded")).toBeTruthy();
  });
});
