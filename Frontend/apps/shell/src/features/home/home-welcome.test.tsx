import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import type { MyWelcomeDto } from "@repo/api";
import { renderWithIntl } from "@/test/intl";
import { FirstWeek, HomeWelcome } from "./home-welcome";

vi.mock("@repo/api/query", () => ({
  usePhoto: () => null,
  useTenantSummary: () => ({
    data: { name: "Carthage · Mid-year", logoUrl: null },
  }),
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
afterEach(cleanup);

const person = (key: string, name: string, job: string | null = null) => ({
  employeeKey: key,
  displayName: name,
  jobTitle: job,
  photoUrl: null,
});
const leila = (): MyWelcomeDto => ({
  message: {
    text: "Start with your photo.",
    author: { name: "Amira Khelifi", employeeKey: "E-AK", photoUrl: null },
    at: "2026-11-17T08:00:00Z",
  },
  me: {
    employeeKey: "E-LB",
    displayName: "Leila Baccouche",
    jobTitle: "Project Manager",
    unit: "Product B Core",
    parentUnit: "Product B",
    place: "Monastir",
    startedOn: "2022-06-16",
    photoUrl: null,
    hasAbout: false,
  },
  manager: person("E-HB", "Hela Ben Amor", "Engineering Manager"),
  managerUnit: "Product B Core",
  managersManager: person("E-OM", "Omar Mansour", "VP, Engineering"),
  teammates: [
    person("E-SD", "Sabrine Daly", "Security Analyst"),
    person("E-RG", "Rania Gharbi", "Senior Software Engineer"),
  ],
  teammateCount: 2,
  reports: [],
  reportCount: 0,
});

it("opens on hello with one button for the photo, and the first week ticks what's done", () => {
  const onEnd = vi.fn();
  renderWithIntl(<HomeWelcome welcome={leila()} onEnd={onEnd} />);
  expect(screen.getByRole("heading", { name: "Welcome to Carthage · Mid-year, Leila" })).toBeTruthy();
  expect(screen.getByText("“Start with your photo.”")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open your profile" }).getAttribute("href")).toBe("/core/profile?tour=core.first-week.photo");
  fireEvent.click(screen.getByRole("button", { name: "Not now" }));
  expect(onEnd).toHaveBeenCalledWith("closed");
  cleanup();

  const booked = {
    id: "1", module: "performance" as const, kind: "one-on-one", title: "1:1 with Hela Ben Amor",
    date: "2026-11-20", href: "/performance/one-on-ones/x", subject: { displayName: "Hela Ben Amor" },
  };
  renderWithIntl(<FirstWeek welcome={leila()} performance upcoming={[booked]} />);
  expect(screen.getByText("1 of 3 done")).toBeTruthy();
  expect(screen.getByText("1:1 with Hela on Friday, November 20")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Write" }).getAttribute("href")).toBe("/core/profile?tour=core.first-week.about");
});
