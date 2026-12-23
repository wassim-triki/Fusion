import { useInsertionEffect } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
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
  pathname: "/people",
  viewing: null as object | null,
}));
function saveGuidance(change: (current: Guidance) => Guidance) {
  mocks.guidance = change(mocks.guidance);
}
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<object>()),
  useGuidance: () => ({
    guidance: mocks.guidance,
    pending: false,
    update: saveGuidance,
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
vi.mock("../view-as", () => ({ useViewAs: () => mocks.viewing }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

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
/** People as someone without Add sees it: three of the four spots. */
function peoplePage({ tours = [PEOPLE], collapsed = false, showPerson = true, canAdd = false }
  : { tours?: Tour[]; collapsed?: boolean; showPerson?: boolean; canAdd?: boolean } = {}) {
  return (
    <IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>
      <div data-tour="people.filters">Unit · Place</div>
      <div data-tour="people.layout">Cards</div>
      {showPerson ? <div data-tour="people.person">Adel Brahim</div> : null}
      {canAdd ? <button data-tour="people.add">Add people</button> : null}
      <Tours tours={tours} />
      <SidebarFoot collapsed={collapsed} />
    </IntlTestProvider>
  );
}

const people = () => render(peoplePage());

const offer = () => screen.findByRole("region", { name: "People in 3 steps" });

beforeEach(() => {
  mocks.guidance = {
    guideHidden: false,
    toursOff: false,
    tours: {},
    active: null,
  };
  mocks.setupShows = false;
  mocks.pathname = "/people";
  mocks.viewing = null;
  sessionStorage.clear();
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
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("region", { name: /People in/ })).toBeNull();
  expect(mocks.guidance.tours["core.people"]?.state).toBe("closed");
});


it("keeps the existing offer through unrelated guidance and definition changes", async () => {
  const view = people();
  const original = await offer();
  mocks.guidance = { ...mocks.guidance, tours: { other: { state: "seen", at: "2026-12-21" } } };
  view.rerender(peoplePage({ tours: [{ ...PEOPLE }] }));
  expect(screen.getByRole("region", { name: "People in 3 steps" })).toBe(original);
});

it("updates the offer when a permitted spot appears and uses the same count in the run", async () => {
  const view = people();
  const original = await offer();
  view.rerender(peoplePage({ canAdd: true }));
  expect(await screen.findByRole("region", { name: "People in 4 steps" })).toBe(original);
  fireEvent.click(screen.getByRole("button", { name: "Show me around" }));
  expect(await screen.findByRole("dialog")).toHaveAccessibleDescription("1 of 4");
});

it("excludes a mounted spot hidden by the current screen", async () => {
  const rect = document.body.getBoundingClientRect();
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
    return this.dataset.tour === "people.add" ? { ...rect, width: 0, height: 0 } : rect;
  });
  render(peoplePage({ canAdd: true }));
  await offer();
  fireEvent.click(screen.getByRole("button", { name: "Show me around" }));
  expect(await screen.findByRole("dialog")).toHaveAccessibleDescription("1 of 3");
});

it("dismisses the folded offer, returns focus to Help, and remembers the dismissal", async () => {
  const view = render(peoplePage({ collapsed: true }));
  await screen.findByRole("button", { name: /Show me around.*People in 3 steps/ });
  const dismiss = screen.getByRole("button", { name: "Not now" });
  dismiss.focus();
  fireEvent.click(dismiss);
  expect(screen.getByRole("button", { name: "Help" })).toHaveFocus();
  expect(mocks.guidance.tours[PEOPLE.id]?.state).toBe("closed");
  view.unmount();
  render(peoplePage({ collapsed: true }));
  expect(screen.queryByRole("button", { name: /Show me around/ })).toBeNull();
});

it("swaps the offer for the next screen's when the address changes after the page renders, as Next does", async () => {
  const team: Tour = { ...PEOPLE, id: "core.team", offer: "My team", path: /^\/core\/team\/?$/ };
  const Address = () => {
    useInsertionEffect(() => window.history.replaceState(null, "", `/core${mocks.pathname}`));
    return null;
  };
  const page = () => <><Address />{peoplePage({ tours: [PEOPLE, team] })}</>;
  const view = render(page());
  await offer();
  mocks.pathname = "/team";
  view.rerender(page());
  expect(screen.queryByRole("region", { name: "People in 3 steps" })).toBeNull();
  await screen.findByRole("region", { name: "My team in 3 steps" });
});

it("removes the offer on navigation and does not reopen an unfinished visit", async () => {
  const view = people();
  await offer();
  fireEvent.click(screen.getByRole("button", { name: "Show me around" }));
  await screen.findByRole("dialog");
  mocks.pathname = "/other";
  window.history.pushState(null, "", "/core/other");
  view.rerender(peoplePage());
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: "Show me around" })).toBeNull();
  mocks.pathname = "/people";
  window.history.pushState(null, "", "/core/people");
  view.rerender(peoplePage());
  expect(mocks.guidance.active).toBeNull();
  await act(() => new Promise((done) => setTimeout(done, 250)));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("reveals the offer after company setup is put away and responds to guidance changes", async () => {
  mocks.setupShows = true;
  const view = people();
  expect(screen.queryByRole("button", { name: "Show me around" })).toBeNull();
  mocks.setupShows = false;
  view.rerender(peoplePage());
  await offer();
  mocks.guidance = { ...mocks.guidance, toursOff: true };
  view.rerender(peoplePage());
  expect(screen.queryByRole("button", { name: "Show me around" })).toBeNull();
  mocks.guidance = { ...mocks.guidance, toursOff: false };
  view.rerender(peoplePage());
  await offer();
  fireEvent.click(screen.getByRole("button", { name: "Not now" }));
  view.rerender(peoplePage());
  expect(screen.queryByRole("button", { name: "Show me around" })).toBeNull();
  mocks.guidance = { ...mocks.guidance, tours: {}, active: null };
  view.rerender(peoplePage());
  await offer();
  mocks.viewing = {};
  view.rerender(peoplePage());
  expect(screen.queryByRole("button", { name: "Show me around" })).toBeNull();
});

it("offers year setup as four screens and starts its first card only on request", async () => {
  const year: Tour = {
    id: "performance.year-setup",
    offer: "Year setup",
    finished: "Year setup tour finished",
    path: /^\/performance\/year\/setup$/,
    followSpots: true,
    maxSteps: 9,
    steps: Array.from({ length: 9 }, (_, step) => ({
      anchor: `year.${step}`,
      title: step ? `Year ${step}` : "Goals phase",
      body: "Your year.",
      leads: [2, 6, 7].includes(step),
    })),
  };
  mocks.pathname = "/year/setup";
  window.history.replaceState(null, "", "/performance/year/setup");
  render(
    <IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>
      {[0, 1, 2].map((step) => <div key={step} data-tour={`year.${step}`}>Dates</div>)}
      <Tours tours={[year]} />
      <SidebarFoot collapsed={false} />
    </IntlTestProvider>
  );
  await screen.findByRole("region", { name: "Year setup in 4 steps" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(mocks.guidance.active).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show me around" }));
  expect(await screen.findByRole("dialog", { name: "Goals phase" })).toHaveAccessibleDescription("1 of 3");
});
