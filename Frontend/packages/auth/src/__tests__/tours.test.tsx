// @vitest-environment happy-dom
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
import { tourStepDone, type Tour } from "../tours/tour-model";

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

it("gives a manager the fourth step, their team's plans", async () => {
  page(true);

  expect((await card()).textContent).toContain("1 of 4");
  fireEvent.click(screen.getByRole("button", { name: /^Next/ }));
  fireEvent.click(
    screen.getByRole("button", { name: "Next: Your team's plans" })
  );
  expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe(
    "Your team's plans"
  );
  expect(mocks.guidance.active).toEqual({ tour: "performance.goals", step: 2 });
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

it("closes on Esc and remembers it was closed, but a finished tour stays finished", async () => {
  page();
  await card();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(mocks.guidance.tours["performance.goals"]?.state).toBe("closed");
  cleanup();

  mocks.guidance = {
    ...mocks.guidance,
    tours: {
      "performance.goals": { state: "finished", at: "2026-11-01T00:00:00Z" },
    },
  };
  window.history.replaceState(
    null,
    "",
    "/performance/goals?tour=performance.goals"
  );
  page();
  await card();
  fireEvent.click(screen.getByRole("button", { name: "Close the tour" }));
  expect(mocks.guidance.tours["performance.goals"]?.state).toBe("finished");
});

it("picks up where it was after a full page load", async () => {
  window.history.replaceState(null, "", "/performance/goals");
  mocks.guidance = {
    ...mocks.guidance,
    active: { tour: "performance.goals", step: 1 },
  };
  page();

  const dialog = await card();
  expect(dialog.getAttribute("aria-label")).toBe("Each goal over the year");
  expect(dialog.textContent).toContain("2 of 3");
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

it("counts its steps once the step it starts on is drawn, as a tab can draw before the data", async () => {
  const view = render(
    <>
      <Tours tours={[GOALS]} />
      <a data-tour="goals.team">Product B Core</a>
    </>
  );
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(screen.queryByRole("dialog")).toBeNull();
  view.rerender(
    <>
      <Tours tours={[GOALS]} />
      <a data-tour="goals.team">Product B Core</a>
      <section data-tour="goals.plan">44%</section>
      <div data-tour="goals.lanes">Close the year's audit findings</div>
      <button data-tour="goals.update-progress">Update progress</button>
    </>
  );

  expect((await card()).textContent).toContain("1 of 4");
});

it("says where it came from, and ends with the notice when the last step's real thing leads away", async () => {
  const YEAR: Tour = {
    id: "performance.year-setup",
    from: "Setup guide: your first year",
    finished: "Your first year is set up",
    path: /^\/performance\/year\/setup\/?$/,
    steps: [
      { anchor: "year.who", title: "Who's in", body: "Everyone, or the people you choose." },
      {
        anchor: "year.launch",
        title: "Launch the year",
        body: "Everyone in gets their plan to write.",
        wait: "Use Launch",
        did: { title: "Launched" },
      },
    ],
  };
  const ui = () => (
    <>
      <section data-tour="year.who">Everyone</section>
      <button data-tour="year.launch">Launch for 100</button>
      <Tours tours={[YEAR]} />
    </>
  );
  window.history.replaceState(null, "", "/performance/year/setup?tour=performance.year-setup");
  mocks.pathname = "/year/setup";
  const view = render(ui());

  expect((await card()).textContent).toContain("Setup guide: your first year");
  fireEvent.click(screen.getByRole("button", { name: "Next: Launch the year" }));
  act(() => tourStepDone("year.launch"));
  // Kept as finished at once: the launch leads to another page right after.
  expect(mocks.guidance.tours["performance.year-setup"]?.state).toBe("finished");
  expect(mocks.guidance.active).toBeNull();

  window.history.replaceState(null, "", "/performance");
  mocks.pathname = "/";
  view.rerender(ui());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("status").textContent).toContain("Your first year is set up");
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

it("picks a how-to up on its next page after a full page load", async () => {
  mocks.guidance = { ...mocks.guidance, active: { tour: "core.change-manager", step: 0 } };
  window.history.replaceState(null, "", "/core/people/omar");
  mocks.pathname = "/people/omar";
  render(
    <>
      <Tours
        tours={[
          {
            id: "core.change-manager",
            finished: "Done",
            path: /^\/core\/people(?:\/[^/]+)?\/?$/,
            steps: [
              { anchor: "people.person", title: "Open their page", body: "", wait: "Click a name", leads: true },
              { anchor: "person.facts", title: "Their manager today", body: "" },
            ],
          },
        ]}
      />
      <section data-tour="person.facts">Reports to Mariam Gharbi</section>
    </>
  );
  expect((await card()).textContent).toContain("Their manager today");
});
