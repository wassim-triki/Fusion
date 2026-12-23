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
  expect(foot.textContent).toContain("2 of 4");
  expect(foot.textContent).toContain("Next: Invite your people");
  fireEvent.click(foot);
  expect(screen.getByText("2 of 4 done")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Invite people" }).getAttribute("href")).toBe("/core/people/invite?tour=core.invite");
  fireEvent.click(screen.getByRole("button", { name: "Hide the setup" }));
  expect(mocks.setup.hide).toHaveBeenCalledOnce();
});

it("leads back to Home once every step is done", () => {
  mocks.setup.show = false;
  mocks.setup.finished = true;
  window.history.replaceState(null, "", "/core/settings/roles");
  show();
  const home = screen.getByRole("link", { name: /Carthage is set up/ });
  expect(home.getAttribute("href")).toBe("/");
  expect(home.textContent).toContain("Back to Home");
});
