import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Guidance } from "@repo/api";
import { HelpMenu } from "../components/help-menu";
import { setTourBoard } from "../tours/tour-model";

const mocks = vi.hoisted(() => ({
  guidance: {
    guideHidden: false,
    toursOff: false,
    tours: {},
    active: null,
  } as Guidance,
  /** Leila: an employee with Core HR and Performance, no team, no HR rights. */
  manager: false,
  hr: false,
  yearAdmin: false,
  started: [] as string[],
}));
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<object>()),
  useGuidance: () => ({
    guidance: mocks.guidance,
    pending: false,
    update: (change: (current: Guidance) => Guidance) => {
      mocks.guidance = change(mocks.guidance);
    },
  }),
}));
vi.mock("@repo/api/react", async (original) => ({
  ...(await original<object>()),
  useFusionViewer: () => ({
    viewer: {
      tenantId: "t-1",
      userId: "u-1",
      moduleEntitlements: ["CoreHR", "Performance"],
      enterableModules: ["core", "performance"],
    },
  }),
}));
vi.mock("../auth-context", () => ({
  useAuth: () => ({ user: { tenantId: "t-1", userId: "u-1" } }),
}));
vi.mock("../view-as", () => ({ useViewAs: () => null }));
vi.mock("../module-navigation", () => ({
  useCorePages: () => ({
    items: [
      { href: "/" },
      { href: "/profile" },
      { href: "/people" },
      { href: "/organization" },
      ...(mocks.manager ? [{ href: "/team" }] : []),
    ],
    pending: false,
    settings: mocks.hr,
  }),
  usePerformancePages: () => ({
    items: [
      ...(mocks.yearAdmin ? [{ href: "/" }] : []),
      { href: "/goals" },
      { href: "/one-on-ones" },
      { href: "/feedback" },
    ],
    pending: false,
    settings: false,
  }),
}));
vi.mock("../roles", async (original) => ({
  ...(await original<object>()),
  canSeeInsights: () => mocks.hr,
  canAccessCoreTeam: () => mocks.manager,
  canManageCoreEmployees: () => mocks.hr,
  canProposeCoreChanges: () => mocks.manager,
}));
vi.mock("../tours/tour-model", async (original) => ({
  ...(await original<object>()),
  startTour: (id: string) => mocks.started.push(id),
}));
vi.mock("../components/ask-fusion-model", async (original) => ({
  ...(await original<object>()),
  canAskFusion: () => true,
}));

const assign = vi.fn();

beforeEach(() => {
  mocks.guidance = {
    guideHidden: false,
    toursOff: false,
    tours: {
      "performance.goals": { state: "finished", at: "2026-11-17T09:00:00Z" },
    },
    active: null,
  };
  mocks.manager = false;
  mocks.hr = false;
  mocks.yearAdmin = false;
  mocks.started = [];
  setTourBoard({ here: ["core.people"], offer: null, running: null });
  assign.mockReset();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...window.location, assign },
  });
});
afterEach(() => {
  cleanup();
  setTourBoard({ here: [] });
});

const openHelp = () => {
  render(<HelpMenu collapsed={false} />);
  fireEvent.click(screen.getByRole("button", { name: /Help/ }));
  return screen.getByRole("dialog", { name: "Help" });
};

it("lists the tours of the person's pages, this page's first, those seen ticked", () => {
  const help = openHelp();
  expect(within(help).getByText("Learn Fusion")).toBeTruthy();
  expect(within(help).getByText("1 of 6 seen")).toBeTruthy();
  const here = within(help).getByRole("group", { name: "On this page" });
  expect(
    within(here).getByRole("button", { name: /People.*Show me around/ })
  ).toBeTruthy();
  const core = within(help).getByRole("group", { name: "Core HR" });
  expect(
    within(core)
      .getAllByRole("button")
      .map((row) => row.textContent)
  ).toEqual(["Organization4 steps"]);
  const performance = within(help).getByRole("group", { name: "Performance" });
  expect(
    within(performance).getByRole("button", { name: /Goals.*Seen/ })
  ).toBeTruthy();
  // Not hers: no team, no Insights, no Settings, no changing a manager.
  for (const name of [
    "My team",
    "Insights",
    "Settings",
    "Change someone's manager",
    "Your team's year",
    "Year setup",
  ])
    expect(within(help).queryByText(name)).toBeNull();
});

it("restarts year setup from Help on the setup page", () => {
  mocks.yearAdmin = true;
  mocks.guidance.toursOff = true;
  setTourBoard({ here: ["performance.year-setup"] });
  const help = openHelp();
  const here = within(help).getByRole("group", { name: "On this page" });
  fireEvent.click(within(here).getByRole("button", { name: /Year setup.*Show me around/ }));
  expect(mocks.started).toEqual(["performance.year-setup"]);
});
