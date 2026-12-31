import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FusionWorkItem } from "@repo/api";
import { IntlTestProvider } from "@repo/ds/testing";
import { shellMessages } from "@/test/intl";
import { UNDO_MS } from "./home-row";
import { ManagerLines } from "./home-lines";

const m = vi.hoisted(() => ({ put: vi.fn(), post: vi.fn(), invalidate: vi.fn() }));
vi.mock("@repo/ds/toast", () => ({ toast: { success: vi.fn(), dismiss: vi.fn() } }));
vi.mock("@tanstack/react-query", async (original) => ({ ...(await original<object>()), useQueryClient: () => ({ invalidateQueries: m.invalidate }) }));
vi.mock("@repo/api/query", () => ({ usePhoto: () => null }));
vi.mock("@repo/api", async (original) => ({
  ...(await original<object>()),
  createPlatformApiClient: () => ({ post: m.post, put: m.put }),
}));
vi.mock("@repo/performance-ui", async (original) => ({
  ...(await original<object>()),
  PlanPanel: ({ planId, onDecided, onClose }: { planId: string; onDecided: (kind: "approved") => void; onClose: () => void }) => (
    <><button onClick={() => onDecided("approved")}>Approve {planId}</button><button onClick={onClose}>Close</button></>
  ),
}));
vi.mock("./your-year", () => ({
  useMyYear: () => ({
    isPending: false,
    isError: false,
    data: {
      currentCycle: {
        objectives: [{
          objectiveId: "o1", title: "Review every model before it reaches the client", status: "OffTrack", progress: 18, href: "/performance/goals?objective=o1",
          startDate: "2026-01-01", endDate: "2026-12-31", lastProgressAt: "2026-06-03T09:00:00Z", line: [{ at: "2026-06-03", progress: 18 }],
        }],
      },
    },
  }),
}));

const off: FusionWorkItem = {
  id: "performance:goals-off-track:p", module: "performance", kind: "goals-off-track", title: "Fatma's goal is off track", context: "Last update 3 Jun",
  href: "/performance/plan", subject: { displayName: "Fatma Jlassi", employeeId: "f" }, quote: "Three models went out unreviewed.",
  actions: [{ label: "Talk it over", path: "/talk" }, { label: "Ask for an update", path: "/ask", primary: true }],
};
const owed: FusionWorkItem = {
  id: "performance:one-on-one-action:a1", module: "performance", kind: "one-on-one-action", title: "Send Omar the BIM training dates",
  context: "One-on-one with Omar", href: "/performance/one-on-ones/s1",
  actions: [{ label: "Mark done", path: "/one-on-ones/s1/actions/a1/done", primary: true }],
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  m.put.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("A manager's Needs you lines (D-177)", () => {
  it("opens a goal off track on Open and ticks an owed action done in its one-on-one", async () => {
    render(
      <IntlTestProvider locale="en" messages={shellMessages.en}>
        <ManagerLines items={[owed, off]} />
      </IntlTestProvider>
    );
    // Goals come first, closed; Open shows its line, its note and what to do.
    expect(screen.queryByText("Three models went out unreviewed.")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /^Open/ })[0]!);
    expect(screen.getByText("Review every model before it reaches the client")).toBeTruthy();
    expect(screen.getAllByText("18%").length).toBeGreaterThan(0);
    expect(screen.getByText("Three models went out unreviewed.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open the goal/ }).getAttribute("href")).toBe("/performance/goals?objective=o1");
    expect(screen.getByRole("button", { name: /Put it on the next one-on-one/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Mark done/ }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(UNDO_MS);
    });
    expect(m.post).toHaveBeenCalledWith("/performance/one-on-ones/s1/actions/a1/done", {});
  });

  it("groups the plans to approve, each opening its own plan, and says it was approved before it leaves", () => {
    const plan = (name: string, waitingSince: string): FusionWorkItem => ({
      id: `performance:plan-decision:${name}`, module: "performance", kind: "plan-decision", title: `${name}'s plan waits on you`, waitingSince,
      href: `/performance/cycles/c1/plans/${name}`, subject: { displayName: name }, lines: [{ text: "A goal", share: 60 }, { text: "Another", share: 40 }],
    });
    render(
      <IntlTestProvider locale="en" messages={shellMessages.en}>
        <ManagerLines items={[plan("Yasmine", "2026-12-22T09:00:00Z"), plan("Nour", "2026-12-17T09:00:00Z"), owed]} />
      </IntlTestProvider>
    );
    expect(screen.getByRole("heading", { name: "2 plans to approve" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((card) => card.textContent)).toEqual([expect.stringContaining("Nour"), expect.stringContaining("Yasmine")]);
    fireEvent.click(screen.getAllByRole("listitem")[1]!.querySelector("button")!);
    fireEvent.click(screen.getByRole("button", { name: "Approve Yasmine" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("button", { name: "Approve Yasmine" })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Approved");
    expect(m.invalidate).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(2000));
    expect(m.invalidate).toHaveBeenCalled();
  });

  it("lists the reviews to write, the first as the primary action, and nudges a late self-review in place", async () => {
    const review = (name: string, extra: Partial<FusionWorkItem> = {}): FusionWorkItem => ({
      id: `performance:manager-assessment:${name}`, module: "performance", kind: "manager-assessment", title: name, href: `/performance/reviews/${name}`,
      subject: { displayName: name, employeeId: name }, actionLabel: "Write review", ...extra,
    });
    const late = review("Haythem Ben Othman", {
      kind: "review-self-late", actionLabel: "Nudge", lines: [{ text: "Self-review not in, due Fri 12 Nov", tone: "warn" }],
      actions: [{ label: "Nudge", path: "/reviews/h/nudge-self", primary: true }],
    });
    render(
      <IntlTestProvider locale="en" messages={shellMessages.en}>
        <ManagerLines items={[review("Yasmine Hamdi"), review("Sana Ouni", { actionLabel: "Continue" }), late, owed]} />
      </IntlTestProvider>
    );
    // Reviews lead in the order served (ready, drafts, then the late one); the first has the primary button.
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Write review", "Continue"]);
    expect(screen.getByRole("link", { name: "Write review" }).getAttribute("href")).toBe("/performance/reviews/Yasmine Hamdi");
    expect(screen.getByText("Self-review not in, due Fri 12 Nov")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Nudge/ }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(UNDO_MS);
    });
    expect(m.post).toHaveBeenCalledWith("/performance/reviews/h/nudge-self", {});
  });
});
