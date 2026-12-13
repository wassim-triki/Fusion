import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FusionWorkItem } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { ReportsCorner } from "./home-band";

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
  away: false, review: null,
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
});
