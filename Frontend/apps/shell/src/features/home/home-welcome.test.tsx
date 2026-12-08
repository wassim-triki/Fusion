import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import type { MyWelcomeDto } from "@repo/api";
import { renderWithIntl } from "@/test/intl";
import { HomeWelcome } from "./home-welcome";

vi.mock("@repo/api/query", () => ({
  usePhoto: () => null,
  useTenantSummary: () => ({
    data: { name: "Carthage · Mid-year", logoUrl: null },
  }),
}));
vi.mock("./your-year", () => ({ useMyYear: () => ({ data: undefined }) }));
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

it("walks hello with HR's message, then the first week that starts with the photo", () => {
  const onEnd = vi.fn();
  renderWithIntl(
    <HomeWelcome welcome={leila()} employeeId="e" performance onEnd={onEnd} />
  );
  expect(
    screen.getByRole("heading", { name: "Welcome to Fusion, Leila" })
  ).toBeTruthy();
  expect(screen.getByText("“Start with your photo.”")).toBeTruthy();
  expect(screen.getByText("For everyone at Carthage · Mid-year")).toBeTruthy();
  expect(
    screen.getByText("Project Manager · Product B Core")
  ).toBeTruthy();
  expect(screen.getByLabelText("1 of 2")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "See your first week" }));
  expect(screen.getByText("Book a first 1:1 with Hela")).toBeTruthy();
  const start = screen.getByRole("link", { name: "Start with your photo" });
  expect(start.getAttribute("href")).toBe(
    "/core/profile?tour=core.first-week.photo"
  );
  fireEvent.click(start);
  expect(onEnd).toHaveBeenCalledWith("finished");
});
