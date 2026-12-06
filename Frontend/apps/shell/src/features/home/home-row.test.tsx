// @vitest-environment happy-dom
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
vi.mock("sonner", () => ({ toast: { success: m.toast } }));
/** The Undo the answer's toast offers. */
const undo = () => (m.toast.mock.calls.at(-1)?.[1] as { action: { label: string; onClick: () => void } }).action;
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: m.invalidate }),
}));
vi.mock("@repo/api/query", () => ({ usePhoto: () => null }));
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
  it("shows a plan as its weights, says the approval in a toast with Undo and sends it once Undo has passed", async () => {
    view(plan);
    expect(screen.getByText("40%")).toBeTruthy();
    expect(screen.getByText("35% of the plan")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Look at it" }).getAttribute("href")
    ).toBe("/performance/cycles/c/plans/p");

    fireEvent.click(screen.getByRole("button", { name: "Approve the plan" }));
    expect(m.toast).toHaveBeenCalledWith("Tarek's plan is approved", expect.objectContaining({
      description: "Tarek is told; the 3 goals are now live on Goals",
      duration: UNDO_MS,
    }));
    expect(undo().label).toBe("Undo");
    expect(screen.queryByRole("button", { name: "Approve the plan" })).toBeNull();
    expect(m.post).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(UNDO_MS);
    });
    expect(m.post).toHaveBeenCalledWith(
      "/performance/cycles/c/plans/p/decision/approve",
      {}
    );
    expect(m.invalidate).toHaveBeenCalled();
  });

  it("takes the answer back with Undo: nothing is sent and the row is as it was", async () => {
    view(plan);
    fireEvent.click(screen.getByRole("button", { name: "Approve the plan" }));
    act(() => undo().onClick());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    });
    expect(m.post).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Approve the plan" })
    ).toBeTruthy();
  });

  it("sends a waiting answer at once when the row goes away", () => {
    const { unmount } = view(plan);
    fireEvent.click(screen.getByRole("button", { name: "Approve the plan" }));
    unmount();
    expect(m.post).toHaveBeenCalledWith(
      "/performance/cycles/c/plans/p/decision/approve",
      {}
    );
  });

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

  it("books a time in one click and says when", async () => {
    const slot = "2099-03-16T09:00:00Z";
    view({
      id: "performance:one-on-one-book:f",
      module: "performance",
      kind: "one-on-one-book",
      title: "No 1:1s with Fares yet",
      context: "Times you're both free",
      href: "/performance/one-on-ones",
      subject: { displayName: "Fares Lachheb", employeeId: "f" },
      booking: {
        slots: [slot],
        path: "/one-on-ones/with/f/book",
        done: {
          title: "Your 1:1 with Fares is booked",
          detail: "It's in both calendars",
        },
      },
    });
    fireEvent.click(screen.getByRole("button", { name: /16 Mar/ }));
    expect(m.toast).toHaveBeenCalledWith("Your 1:1 with Fares is booked", expect.objectContaining({
      description: expect.stringMatching(/16 Mar.* · It's in both calendars$/),
    }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(UNDO_MS);
    });
    expect(m.post).toHaveBeenCalledWith(
      "/performance/one-on-ones/with/f/book",
      { at: slot }
    );
  });
});
