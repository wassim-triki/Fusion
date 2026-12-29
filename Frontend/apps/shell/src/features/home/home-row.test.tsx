import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FusionWorkItem } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { HomeRow, UNDO_MS } from "./home-row";

const m = vi.hoisted(() => ({ post: vi.fn(), invalidate: vi.fn(), toast: vi.fn() }));
vi.mock("./home-feedback", () => ({ feedbackRequestId: () => null, AnswerFeedbackButton: () => null }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: m.toast, dismiss: vi.fn() } }));
/** The Undo the answer's toast offers. */
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: m.invalidate }),
}));
vi.mock("@repo/api/query", () => ({ usePhoto: () => null }));
vi.mock("@repo/api/photo", () => ({ usePersonPhoto: () => null }));
vi.mock("@repo/api", async (original) => ({
  ...(await original<object>()),
  createPlatformApiClient: () => ({ post: m.post }),
}));

const plan: FusionWorkItem = {
  id: "performance:plan-decision:p",
  module: "performance",
  kind: "plan-decision",
  title: "Tarek sent their plan for FY2027",
  context: "3 goals · sent Wed 11 Nov · waiting 2 days",
  href: "/performance/cycles/c/plans/p",
  subject: { displayName: "Tarek Ayari", employeeId: "tarek" },
  lines: [
    { text: "Ship the design system's v2", meta: "40% of the plan", share: 40 },
    { text: "Cut handoff rework by half", meta: "35% of the plan", share: 35 },
    {
      text: "Grow two designers to senior",
      meta: "25% of the plan",
      share: 25,
    },
  ],
  decision: {
    approvePath: "/cycles/c/plans/p/decision/approve",
    declinePath: "/cycles/c/plans/p/decision/return",
    declineLabel: "Ask for a change",
    approveLabel: "Approve the plan",
    approved: {
      title: "Tarek's plan is approved",
      detail: "Tarek is told; the 3 goals are now live on Goals",
    },
  },
};

const view = (item: FusionWorkItem) =>
  render(
    <IntlTestProvider locale="en" messages={shellMessages.en}>
      <HomeRow item={item} />
    </IntlTestProvider>
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  m.post.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("A Needs you row answered in place (D-111)", () => {
  it("brings the row back with the reason when the module refuses", async () => {
    m.post.mockRejectedValue(new Error("Someone answered first"));
    view(plan);
    fireEvent.click(screen.getByRole("button", { name: "Approve the plan" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(UNDO_MS);
    });
    expect(screen.getByRole("alert").textContent).toBe(
      "Someone answered first"
    );
    expect(
      screen.getByRole("button", { name: "Approve the plan" })
    ).toBeTruthy();
  });
});
