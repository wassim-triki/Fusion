// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FusionWorkItem } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { HomePeople } from "./home-people";

const person = (employeeId: string, name: string, jobTitle: string) => ({
  employeeId, employeeKey: `E-${employeeId}`, name, jobTitle, photo: null, joinsOn: null, events: [], oneOnOneAt: null, attention: null, away: false,
});
vi.mock("@repo/api/photo", () => ({ usePersonPhoto: () => null }));
vi.mock("@repo/api/query", () => ({
  usePhoto: () => null,
  useTeamBand: () => ({
    team: {
      isLoading: false,
      data: {
        manager: { displayName: "Mariam Gharbi", jobTitle: "VP, Product", photoUrl: null },
        reportsTo: { displayName: "Amira Khelifi", jobTitle: "Chief Technology Officer", photoUrl: null },
        members: [],
      },
    },
    managerPhoto: null,
    perf: {
      year: {
        data: {
          people: [
            { employeeId: "aicha", goals: [{ status: "AtRisk" }] },
            { employeeId: "sofiene", goals: [{ status: "OffTrack" }, { status: "AtRisk" }] },
            { employeeId: "salah", goals: [{ status: "OnTrack" }] },
          ],
        },
      },
    },
    members: [person("aicha", "Aicha Bouazizi", "QA Automation Engineer"), person("sofiene", "Sofiene Jebali", "Project Manager"), person("salah", "Salah Ben Hassine", "Security Analyst")],
  }),
}));
afterEach(cleanup);

const work = [
  {
    id: "off", module: "performance", kind: "goals-off-track", title: "Sofiene has 1 off track and 1 at risk", context: "Last update 31 Oct", href: "/performance/team",
    subject: { displayName: "Sofiene Jebali", employeeId: "sofiene" }, quote: "Lost two people to the client escalation.",
    lines: [{ text: "Document the team's runbooks", meta: "Off track since 2 Aug", tone: "bad" }],
    actions: [{ label: "Ask for an update", path: "/x", primary: true }],
  },
  { id: "book", module: "performance", kind: "one-on-one-book", title: "No 1:1 with Salah yet", href: "/performance/one-on-ones", subject: { displayName: "Salah Ben Hassine", employeeId: "salah" } },
] as FusionWorkItem[];

const view = () =>
  render(
    <IntlTestProvider locale="en" messages={shellMessages.en}>
      <QueryClientProvider client={new QueryClient()}>
        <HomePeople work={work} performance greeting="Good morning, Mariam" sub="Wednesday 18 November · Carthage" actions={null} />
      </QueryClientProvider>
    </IntlTestProvider>
  );

describe("A manager's people (D-150)", () => {
  it("draws the manager under theirs with each report's one thing and a count where they need the manager", () => {
    view();
    expect(screen.getByRole("heading", { level: 1, name: "Good morning, Mariam" })).toBeTruthy();
    expect(screen.getByText("Amira Khelifi")).toBeTruthy();
    expect(screen.getByText("You")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Aicha Bouazizi/ }).textContent).toContain("Goal at risk");
    expect(screen.getByRole("button", { name: /Salah Ben Hassine/ }).textContent).toContain("No 1:1 yet");
    expect(screen.getByLabelText("1 thing needs you", { selector: "button[aria-pressed='true'] span" })).toBeTruthy();
  });

  it("opens the most urgent person in place with their work, their words and Ask for an update; another face opens theirs", () => {
    view();
    const sofiene = screen.getByRole("button", { name: /Sofiene Jebali/ });
    expect(sofiene.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Sofiene has 1 off track and 1 at risk")).toBeTruthy();
    expect(screen.getByText("Lost two people to the client escalation.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ask for an update" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sofiene's page" }).getAttribute("href")).toBe("/core/people/E-sofiene");
    expect(screen.getByRole("link", { name: "Talk it over" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Salah Ben Hassine/ }));
    expect(screen.getByText("No 1:1 with Salah yet")).toBeTruthy();
    expect(screen.queryByText("Sofiene has 1 off track and 1 at risk")).toBeNull();
  });
});
