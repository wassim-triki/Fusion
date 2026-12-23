import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Guidance } from "@repo/api";
import { presentSteps, Tours } from "../tours/tours";
import { startTour, tourStepDone, type Tour } from "../tours/tour-model";

const mocks = vi.hoisted(() => ({
  guidance: {
    guideHidden: false,
    toursOff: false,
    tours: {},
    active: null,
  } as Guidance,
  viewing: null as object | null,
  pathname: "/goals",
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
vi.mock("../auth-context", () => ({
  useAuth: () => ({ user: { tenantId: "t-1", userId: "u-1" } }),
}));
vi.mock("../view-as", () => ({ useViewAs: () => mocks.viewing }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

const GOALS: Tour = {
  id: "performance.goals",
  finished: "Goals tour finished",
  path: /^\/performance\/goals\/?$/,
  steps: [
    {
      anchor: "goals.plan",
      title: "Your plan for the year",
      body: "How far your plan is.",
    },
    {
      anchor: "goals.lanes",
      title: "Each goal over the year",
      body: "The line is where the goal stands.",
    },
    {
      anchor: "goals.team",
      title: "Your team's plans",
      body: "Your team's goals.",
    },
    {
      anchor: "goals.update-progress",
      title: "Update progress",
      body: "Record where one goal stands.",
      wait: "Use Update progress",
      did: { title: "Saved", note: "Your manager sees it on their Home" },
    },
  ],
};

/** Leila's Goals page: no team, so no team tab. */
function page(team = false) {
  return render(
    <>
      <section data-tour="goals.plan">44%</section>
      <div data-tour="goals.lanes">Close the year's audit findings</div>
      {team ? <a data-tour="goals.team">Product B Core</a> : null}
      <button data-tour="goals.update-progress">Update progress</button>
      <Tours tours={[GOALS]} />
    </>
  );
}

const card = () => screen.findByRole("dialog");

beforeEach(() => {
  mocks.guidance = {
    guideHidden: false,
    toursOff: false,
    tours: {},
    active: null,
  };
  sessionStorage.clear();
  mocks.viewing = null;
  mocks.pathname = "/goals";
  window.history.replaceState(
    null,
    "",
    "/performance/goals?tour=performance.goals"
  );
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

it("starts from the address, leaves out a spot that isn't on the page, and names the next step", async () => {
  page();

  const dialog = await card();
  expect(dialog.getAttribute("aria-label")).toBe("Your plan for the year");
  expect(dialog.textContent).toContain("1 of 3");
  expect(
    screen.getByRole("button", { name: "Next: Each goal over the year" })
  ).toBeTruthy();
  expect(window.location.search).toBe("");
  expect(mocks.guidance.tours["performance.goals"]?.state).toBe("seen");
  expect(mocks.guidance.active).toEqual({ tour: "performance.goals", step: 0 });
});

it("waits for the real thing, says what changed, and records the finish", async () => {
  page();
  await card();
  fireEvent.click(
    screen.getByRole("button", { name: "Next: Each goal over the year" })
  );
  expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Next: Update progress" })
  );

  expect(screen.getByText("Use Update progress")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Skip" })).toBeTruthy();

  act(() =>
    tourStepDone("goals.update-progress", {
      item: "Close the year's audit findings",
      signal: "On track",
      meta: "7 of 12 findings",
    })
  );
  const done = screen.getByRole("dialog");
  expect(done.getAttribute("aria-label")).toBe("Saved");
  expect(done.textContent).toContain("Your manager sees it on their Home");
  expect(done.textContent).toContain("7 of 12 findings");

  fireEvent.click(screen.getByRole("button", { name: "Finish the tour" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("status").textContent).toContain(
    "Goals tour finished"
  );
  expect(mocks.guidance.tours["performance.goals"]?.state).toBe("finished");
  expect(mocks.guidance.active).toBeNull();
});

it("runs nowhere else, and not while seeing Fusion as someone", async () => {
  window.history.replaceState(
    null,
    "",
    "/performance/one-on-ones?tour=performance.goals"
  );
  page();
  await waitFor(() => expect(window.location.search).toBe(""));
  expect(screen.queryByRole("dialog")).toBeNull();
  cleanup();

  mocks.viewing = { name: "Leila" };
  window.history.replaceState(
    null,
    "",
    "/performance/goals?tour=performance.goals"
  );
  page();
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("counts the steps of a tour's later pages, from the earlier ones too, and leaves out those it can't reach", () => {
  const steps = [
    { anchor: "a", title: "", body: "", leads: true },
    { anchor: "b", title: "", body: "" },
    { anchor: "c", title: "", body: "" },
  ];
  // On the first page only its spot is drawn: the rest are on the page it leads to.
  expect(presentSteps(steps, 0, (anchor) => anchor === "a")).toEqual([0, 1, 2]);
  // Picked up on the next page, where one spot isn't this person's.
  expect(presentSteps(steps, 1, (anchor) => anchor === "b")).toEqual([0, 1]);
  // Without a step leading away, a missing spot stays out.
  expect(presentSteps(steps.map((step) => ({ ...step, leads: false })), 0, (anchor) => anchor !== "b")).toEqual([0, 2]);
});

it("runs a how-to from Ask Fusion across pages: a name opens the next page, the change done ends it", async () => {
  const HOW_TO: Tour = {
    id: "core.change-manager",
    finished: "You know how to change a manager",
    path: /^\/core\/people(?:\/[^/]+)?\/?$/,
    steps: [
      { anchor: "people.person", title: "Open their page", body: "Click the person's name.", wait: "Click a name", leads: true },
      { anchor: "person.facts", title: "Their manager today", body: "Who they report to now." },
      { anchor: "person.change", title: "Make a change", body: "Pick the new manager.", wait: "Use Make a change", did: { title: "Done" } },
    ],
  };
  window.history.replaceState(null, "", "/core/people?tour=core.change-manager&from=ask");
  mocks.pathname = "/people";
  const view = render(
    <>
      <Tours tours={[HOW_TO]} />
      <a data-tour="people.person">Omar Mansour</a>
    </>
  );

  const first = await card();
  expect(first.textContent).toContain("From Ask Fusion");
  expect(first.textContent).toContain("Open their page");
  expect(first.textContent).toContain("Click a name");
  // The address keeps neither the tour nor where it came from.
  expect(window.location.search).toBe("");

  window.history.replaceState(null, "", "/core/people/omar");
  mocks.pathname = "/people/omar";
  view.rerender(
    <>
      <Tours tours={[HOW_TO]} />
      <section data-tour="person.facts">Reports to Mariam Gharbi</section>
      <button data-tour="person.change">Make a change</button>
    </>
  );
  await waitFor(() => expect(screen.getByRole("dialog").textContent).toContain("Their manager today"));
  expect(screen.getByRole("dialog").textContent).toContain("From Ask Fusion");
  // Back would lead to the page left behind.
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  expect(mocks.guidance.active).toEqual({ tour: "core.change-manager", step: 1 });

  fireEvent.click(screen.getByRole("button", { name: "Next: Make a change" }));
  act(() => tourStepDone("person.change", { item: "Omar Mansour now reports to Sami Ben Youssef" }));
  expect(mocks.guidance.tours["core.change-manager"]?.state).toBe("finished");
  expect(screen.getByRole("dialog").textContent).toContain("Omar Mansour now reports to Sami Ben Youssef");
});

it("starts Around Fusion by itself on Home once, and not again after it's closed", async () => {
  mocks.pathname = "/";
  window.history.replaceState(null, "", "/");
  const around: Tour = {
    id: "home.around",
    finished: "Around Fusion done",
    auto: true,
    path: /^\/$/,
    steps: [
      { anchor: "nav.modules", title: "Everything you can open", body: "Core HR and Performance." },
      { anchor: "nav.search", title: "Find anyone", body: "People, teams and pages." },
    ],
  };
  const home = () => (
    <>
      <ul data-tour="nav.modules"><li>Core HR</li></ul>
      <div data-tour="nav.search">Search</div>
      <Tours tours={[around]} />
    </>
  );
  const first = render(home());
  expect(await card()).toHaveTextContent("Everything you can open");
  expect(mocks.guidance.tours["home.around"]?.state).toBe("seen");
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(mocks.guidance.tours["home.around"]?.state).toBe("closed"));
  first.unmount();

  render(home());
  await act(() => new Promise((done) => setTimeout(done, 50)));
  expect(screen.queryByRole("dialog")).toBeNull();
});

const setup: Tour = {
  id: "performance.year-setup",
  finished: "Year setup tour finished",
  path: /^\/performance\/year\/setup$/,
  offer: "Year setup",
  followSpots: true,
  dim: false,
  maxSteps: 9,
  steps: ["Goals", "Check-in", "Reviews", "Your whole company", "Leave someone out", "See who's in",
    "People who join later", "Company goals", "Launch"].map((title, index) => ({
    anchor: `setup.${index}`,
    title,
    body: title,
    wait: index === 8 ? "Hold to launch" : [2, 6, 7].includes(index) ? "Use the page's Next" : undefined,
    leads: [2, 6, 7].includes(index),
    did: index === 8 ? { title: "Year launched" } : undefined,
  })),
};
const setupTours = [setup];

function setupPage(spots: number[], edit = 0, picker = false) {
  return (
    <>
      <Tours tours={setupTours} />
      {spots.map((at) => (
        <div key={`${at}:${edit}`} data-tour={setup.steps[at]!.anchor}>{setup.steps[at]!.title}</div>
      ))}
      {picker ? <div role="dialog" aria-label="Date picker" data-state="open" /> : null}
    </>
  );
}

it("starts by request, keeps the active card through edits and reload, and follows page navigation", async () => {
  const getEntriesByType = performance.getEntriesByType;
  performance.getEntriesByType = () => [{ type: "reload" } as PerformanceNavigationTiming];
  try {
    await checkYearSetupNavigation();
  } finally {
    performance.getEntriesByType = getEntriesByType;
  }
});

async function checkYearSetupNavigation() {
  mocks.pathname = "/year/setup";
  window.history.replaceState(null, "", "/performance/year/setup");
  const dates = [0, 1, 2];
  const view = render(setupPage([]));
  expect(screen.queryByRole("dialog")).toBeNull();
  act(() => startTour(setup.id));
  view.rerender(setupPage(dates));
  expect(await card()).toHaveAccessibleName("Goals");
  expect(screen.getByRole("dialog")).toHaveAccessibleDescription("1 of 3");
  const spot = document.querySelector<HTMLElement>('[data-slot="tour-spot"]');
  expect(spot?.style.boxShadow).toContain("var(--primary)");
  expect(spot?.style.boxShadow).not.toContain("200vmax");

  fireEvent.click(screen.getByRole("button", { name: "Next: Check-in" }));
  expect(await card()).toHaveAccessibleName("Check-in");
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(await card()).toHaveAccessibleName("Goals");

  for (const at of dates) {
    if (at > 0) fireEvent.click(screen.getByRole("button", { name: `Next: ${setup.steps[at]!.title}` }));
    expect(await card()).toHaveAccessibleName(setup.steps[at]!.title);
    // Other cards remain mounted while an edit briefly replaces the active spot.
    view.rerender(setupPage(dates.filter((index) => index !== at), at));
    await act(() => Promise.resolve());
    view.rerender(setupPage(dates, at + 1, true));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: setup.steps[at]!.title })).toBeNull());
    view.rerender(setupPage(dates, at + 2));
    expect(await card()).toHaveAccessibleName(setup.steps[at]!.title);
    expect(mocks.guidance.active).toEqual({ tour: setup.id, step: at });
  }
  expect(screen.getByRole("dialog")).toHaveTextContent("Use the page's Next");
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(await card()).toHaveAccessibleName("Check-in");
  fireEvent.click(screen.getByRole("button", { name: "Next: Reviews" }));
  expect(await card()).toHaveAccessibleName("Reviews");
  view.unmount();
  const reloaded = render(setupPage(dates));
  expect(await card()).toHaveAccessibleName("Reviews");

  const who = [3, 4, 5, 6];
  reloaded.rerender(setupPage(who));
  const chart = await screen.findByRole("dialog", { name: "Your whole company" });
  expect(chart).toHaveAccessibleDescription("1 of 4");
  expect(chart.querySelectorAll("i")).toHaveLength(4);
  fireEvent.click(screen.getByRole("button", { name: "Next: Leave someone out" }));
  expect(await card()).toHaveTextContent("2 of 4");

  reloaded.rerender(setupPage(who, 1));
  expect(await screen.findByRole("dialog", { name: "Leave someone out" })).toHaveTextContent("2 of 4");
  expect(mocks.guidance.active).toEqual({ tour: setup.id, step: 4 });
  reloaded.unmount();

  const resumed = render(setupPage(who));
  expect(await screen.findByRole("dialog", { name: "Leave someone out" })).toHaveTextContent("2 of 4");
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(await card()).toHaveAccessibleName("Your whole company");
  for (const at of who.slice(1)) {
    fireEvent.click(screen.getByRole("button", { name: `Next: ${setup.steps[at]!.title}` }));
    expect(await card()).toHaveTextContent(`${at - 2} of 4`);
  }
  expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(await card()).toHaveAccessibleName("See who's in");
  fireEvent.click(screen.getByRole("button", { name: "Next: People who join later" }));

  for (const at of [7, 3, 7, 8]) {
    resumed.rerender(setupPage(at === 3 ? who : [at]));
    const dialog = await screen.findByRole("dialog", { name: setup.steps[at]!.title });
    if (at === 3) expect(dialog).toHaveTextContent("1 of 4");
    else {
      expect(dialog).not.toHaveAccessibleDescription();
      expect(dialog.querySelectorAll("i")).toHaveLength(0);
    }
    expect(mocks.guidance.active).toEqual({ tour: setup.id, step: at });
  }

  expect(screen.getByRole("dialog")).toHaveTextContent("Hold to launch");
  act(() => tourStepDone("setup.8"));
  expect(screen.getByRole("dialog")).toHaveAccessibleName("Year launched");
  expect(mocks.guidance.tours[setup.id]?.state).toBe("finished");
  expect(mocks.guidance.active).toBeNull();
}

it("starts on the current setup screen from a requested address", async () => {
  window.history.replaceState(null, "", "/performance/year/setup?step=goals&tour=performance.year-setup");
  render(setupPage([7]));
  expect(await card()).toHaveAccessibleName("Company goals");
  expect(mocks.guidance.active).toEqual({ tour: setup.id, step: 7 });
});

it("doesn't auto-start year setup again after closing, and still starts from Help with offers off", async () => {
  mocks.pathname = "/year/setup";
  window.history.replaceState(null, "", "/performance/year/setup");
  const dates = [0, 1, 2];
  const first = render(setupPage(dates));
  act(() => startTour(setup.id));
  expect(await card()).toHaveAccessibleName("Goals");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(mocks.guidance.tours[setup.id]?.state).toBe("closed");
  first.unmount();

  const again = render(setupPage(dates));
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  expect(screen.queryByRole("dialog")).toBeNull();
  again.unmount();

  mocks.guidance = { ...mocks.guidance, tours: {}, toursOff: true };
  render(setupPage(dates));
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  expect(screen.queryByRole("dialog")).toBeNull();
  act(() => startTour(setup.id));
  expect(await card()).toHaveAccessibleName("Goals");
});
