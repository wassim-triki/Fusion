// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "../messages/en.json";
import { SetupFoot } from "../components/setup-foot";

const mocks = vi.hoisted(() => ({
  setup: {
    show: true,
    finished: false,
    hide: vi.fn(),
    guide: {
      pending: false,
      doneCount: 2,
      open: "invite" as string | null,
      people: 101,
      faces: [],
      steps: [
        { key: "company", done: true },
        { key: "organization", done: true },
        { key: "invite", done: false },
        { key: "roles", done: false },
        { key: "performance", done: false },
      ],
    },
  },
}));
vi.mock("@repo/api/query", async (original) => ({
  ...(await original<object>()),
  useTenantSummary: () => ({ data: { name: "Carthage" } }),
}));
vi.mock("../company-setup", async (original) => ({
  ...(await original<object>()),
  useCompanySetup: () => mocks.setup,
}));

const show = (collapsed = false) =>
  render(
    <IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>
      <SetupFoot collapsed={collapsed} />
    </IntlTestProvider>,
  );

beforeEach(() => {
  mocks.setup.show = true;
  mocks.setup.finished = false;
  mocks.setup.guide.open = "invite";
  mocks.setup.hide.mockClear();
});
afterEach(cleanup);

it("carries the setup on every page: how far, the next step, and the checklist with its action starting its tour", () => {
  show();
  const foot = screen.getByRole("button", { name: /Setting up Carthage/ });
  expect(foot.textContent).toContain("2 of 5");
  expect(foot.textContent).toContain("Next: Invite your people");
  fireEvent.click(foot);
  expect(screen.getByText("2 of 5 done")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Invite people" }).getAttribute("href")).toBe("/core/people/invite?tour=core.invite");
  expect(screen.getByRole("link", { name: "Your first year" }).getAttribute("href")).toBe("/performance/year/setup");
  fireEvent.click(screen.getByRole("button", { name: "Hide the setup" }));
  expect(mocks.setup.hide).toHaveBeenCalledOnce();
});

it("folds to an icon with the count, and is gone once the setup is done or hidden", () => {
  const view = show(true);
  expect(screen.getByRole("button", { name: "Setting up Carthage, 2 of 5" })).toBeTruthy();
  mocks.setup.show = false;
  view.rerender(
    <IntlTestProvider locale="en" messages={{ ...dsEn, ...authEn }}>
      <SetupFoot collapsed={false} />
    </IntlTestProvider>,
  );
  expect(screen.queryByRole("button", { name: /Setting up/ })).toBeNull();
});

it("says All done once every step is, until the company's open view is closed", () => {
  mocks.setup.show = false;
  mocks.setup.finished = true;
  mocks.setup.guide.open = null;
  show();
  expect(screen.getByRole("button", { name: /Setting up Carthage/ }).textContent).toContain("All done");
});
