// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FusionWorkItem, YearDto } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { HomeCompany } from "./home-company";
import { HomeTeam } from "./home-team";

const m = vi.hoisted(() => ({ nudge: vi.fn(), year: null as unknown }));
vi.mock("@repo/api", async (original) => ({
  ...(await original<object>()),
  createPerformanceApi: () => ({
    getWorkspaceContext: async () => ({
      capabilities: { administers: true },
      selected: { id: "c" },
    }),
    year: async () => m.year,
    nudge: m.nudge,
  }),
}));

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
vi.mock("@repo/api/query", () => ({
  useTeamBand: () => ({
    team: { isLoading: false, data: { members: [] } },
    perf: {
      year: {
        data: {
          people: [
            {
              employeeId: "fares",
              goals: [{ status: "OffTrack" }, { status: "OffTrack" }],
            },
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
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        {ui}
      </QueryClientProvider>
    </IntlTestProvider>
  );

afterEach(cleanup);

describe("Home for a manager and an administrator (D-110, D-115)", () => {
  it("shows the team as cards with one thing each and a count where they need the viewer, opening the person", () => {
    const work = [
      {
        id: "1",
        module: "performance",
        kind: "plan-decision",
        title: "Tarek sent their plan",
        href: "/p",
        subject: { displayName: "Tarek Ayari", employeeId: "tarek" },
      },
      {
        id: "2",
        module: "performance",
        kind: "goals-off-track",
        title: "Fares's 2 goals are off track",
        href: "/p",
        subject: { displayName: "Fares Lachheb", employeeId: "fares" },
      },
      {
        id: "3",
        module: "performance",
        kind: "one-on-one-book",
        title: "No 1:1s with Fares yet",
        href: "/o",
        subject: { displayName: "Fares Lachheb", employeeId: "fares" },
      },
    ] as FusionWorkItem[];
    view(<HomeTeam work={work} performance />);
    const fares = screen.getByRole("link", { name: /Fares Lachheb/ });
    expect(fares.getAttribute("href")).toBe("/core/people/E-fares");
    expect(fares.textContent).toContain("2 off track");
    expect(screen.getByLabelText("2 things need you")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Salah Ben Hassine/ }).textContent
    ).toContain("All on track");
    expect(
      screen.getByRole("link", { name: /Tarek Ayari/ }).textContent
    ).toContain("Plan to approve");
    expect(screen.getByText("3 people")).toBeTruthy();
  });

  it("gives the administrator the year's day, the number to act on with its people and nudge, and what's next", async () => {
    m.year = {
      cycleId: "c",
      name: "FY2027",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      today: "2026-07-01",
      state: "Active",
      phase: "Execution",
      scope: "Company",
      total: 96,
      nextMove: null,
      me: null,
      version: 1,
      review: null,
      planningClosedOn: "2026-02-01",
      steps: [
        {
          phase: "Execution",
          start: "2026-02-01",
          end: "2027-02-28",
          estimated: false,
          state: "Current",
          count: 90,
          groups: [
            { standing: "updated", count: 52, people: [] },
            {
              standing: "earlier",
              count: 38,
              people: [
                {
                  employeeId: "a",
                  name: "Aicha Bouazizi",
                  unitName: "QA",
                  standing: "earlier",
                  since: null,
                  employeeKey: null,
                  reviewId: null,
                  managerName: null,
                  goalState: null,
                  goalTitle: null,
                  moreGoals: 0,
                },
              ],
            },
          ],
        },
        {
          phase: "Review",
          start: "2027-03-01",
          end: "2027-03-31",
          estimated: true,
          state: "Ahead",
          count: 0,
          groups: [],
        },
      ],
    } satisfies Partial<YearDto>;
    m.nudge.mockResolvedValue({ nudged: 38, skipped: [] });
    view(<HomeCompany enabled />);
    expect(await screen.findByText("Execution, day 182 of 365")).toBeTruthy();
    expect(
      screen.getByText("people haven't updated a goal in 30 days")
    ).toBeTruthy();
    expect(screen.getByText(/^Reviews open Mon 1 Mar/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "38 people haven't updated a goal in 30 days",
      })
    );
    expect(await screen.findByText("Aicha Bouazizi")).toBeTruthy();
    expect(screen.getByText("and 37 more")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nudge them" }));
    await waitFor(() =>
      expect(m.nudge).toHaveBeenCalledWith("c", { standings: ["lastMonth", "earlier", "never"] })
    );
    expect(await screen.findByText("38 reminded")).toBeTruthy();
  });
});
