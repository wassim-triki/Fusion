// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Guidance } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "../messages/en.json";
import { SidebarFoot } from "../components/tour-offer-foot";
import { Tours } from "../tours/tours";
import type { Tour } from "../tours/tour-model";

const mocks = vi.hoisted(() => ({
  guidance: {
    guideHidden: false,
    toursOff: false,
    tours: {},
    active: null,
  } as Guidance,
  setupShows: false,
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
  useTenantSummary: () => ({ data: { name: "Carthage" } }),
}));
vi.mock("../company-setup", async (original) => ({
  ...(await original<object>()),
  useCompanySetup: () => ({
    show: mocks.setupShows,
    finished: false,
    hide: vi.fn(),
    guide: {
      pending: false,
      doneCount: 2,
      open: "invite",
      steps: [{ key: "invite", done: false }],
    },
  }),
}));
vi.mock("../auth-context", () => ({
  useAuth: () => ({ user: { tenantId: "t-1", userId: "u-1" } }),
}));
vi.mock("../view-as", () => ({ useViewAs: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/people" }));

const PEOPLE: Tour = {
  id: "core.people",
  offer: "People",
  finished: "People tour finished",
  path: /^\/core\/people\/?$/,
  steps: [
    { anchor: "people.filters", title: "Narrow the list", body: "Add a unit." },
    {
      anchor: "people.layout",
      title: "Cards or table",
      body: "Cards show faces.",
    },
    { anchor: "people.person", title: "Open someone", body: "Their page." },
    { anchor: "people.add", title: "Add people", body: "One or many." },
  ],
};
/** Started from the setup guide, never offered. */
const INVITE: Tour = { ...PEOPLE, id: "core.setup.invite", offer: undefined };

/** People as someone without Add sees it: three of the four spots. */
function people(tours: Tour[] = [PEOPLE], setup = true) {
  return render(
    <IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>
      <div data-tour="people.filters">Unit · Place</div>
      <div data-tour="people.layout">Cards</div>
      <div data-tour="people.person">Adel Brahim</div>
      <Tours tours={tours} />
      <SidebarFoot collapsed={false} setup={setup} />
    </IntlTestProvider>
  );
}

const offer = () => screen.findByRole("region", { name: "People in 3 steps" });

beforeEach(() => {
  mocks.guidance = {
    guideHidden: false,
    toursOff: false,
    tours: {},
    active: null,
  };
  mocks.setupShows = false;
  window.history.replaceState(null, "", "/core/people");
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top: 200,
    left: 300,
    width: 400,
    height: 80,
    bottom: 280,
    right: 700,
    x: 300,
    y: 200,
    toJSON: () => ({}),
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("offers a screen's tour on the first visit, counting the steps this person will see, and never starts it", async () => {
  people();

  await offer();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(mocks.guidance.tours["core.people"]).toBeUndefined();
});

it("starts the tour from Show me around and leaves the foot while it runs", async () => {
  people();

  fireEvent.click(
    await screen.findByRole("button", { name: "Show me around" })
  );
  expect((await screen.findByRole("dialog")).getAttribute("aria-label")).toBe(
    "Narrow the list"
  );
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
  expect(mocks.guidance.tours["core.people"]?.state).toBe("seen");
});

it("Not now closes the offer for good", async () => {
  people();

  fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
  expect(mocks.guidance.tours["core.people"]?.state).toBe("closed");
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
  cleanup();
  people();
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
});

it("offers nothing once the tour was seen, with tours off, or for a tour started from elsewhere", async () => {
  mocks.guidance = {
    ...mocks.guidance,
    tours: { "core.people": { state: "finished", at: "2026-11-17T09:00:00Z" } },
  };
  const seen = people();
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
  seen.unmount();

  mocks.guidance = { ...mocks.guidance, tours: {}, toursOff: true };
  const off = people();
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
  off.unmount();

  mocks.guidance = { ...mocks.guidance, toursOff: false };
  people([INVITE]);
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
});

it("takes the setup's place at the foot while it offers, and gives it back after", async () => {
  mocks.setupShows = true;
  people();

  await offer();
  expect(
    screen.queryByRole("button", { name: /Setting up Carthage/ })
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show me around" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: /Setting up Carthage/ })
    ).toBeTruthy()
  );
});

it("offers in Settings, where the setup stays out of the foot", async () => {
  mocks.setupShows = true;
  people([PEOPLE], false);

  fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
  expect(
    screen.queryByRole("button", { name: /Setting up Carthage/ })
  ).toBeNull();
});
