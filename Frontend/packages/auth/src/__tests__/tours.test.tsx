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
import { Tours } from "../tours/tours";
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
