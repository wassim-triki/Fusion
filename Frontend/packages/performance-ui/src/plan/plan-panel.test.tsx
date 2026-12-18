import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type * as Api from "@repo/api";
import type { EmployeePlanDto } from "@repo/api";
import { PlanPanel } from "./plan-panel";

const api = vi.hoisted(() => ({
  approvePlan: vi.fn(async () => ({})),
  returnPlan: vi.fn(async () => ({})),
}));

const plan = {
  id: "p1",
  cycleId: "c1",
  version: 5,
  cycleName: "FY2027",
  state: "Submitted",
  submittedAt: "2026-12-15T09:00:00Z",
  approvedAt: null,
  isLocked: false,
  canDecide: true,
  employee: { id: "e1", name: "Aicha Bouazizi" },
  history: [],
  changesSinceReturn: [],
  objectives: [
    {
      id: "g1",
      title: "Model every new project in BIM",
      parentObjectiveId: null,
      directionPath: [],
      planWeight: 100,
      measurementSummary: "30 → 90% of projects",
      measurement: {
        method: "NumericTarget",
        baseline: 30,
        target: 90,
        unit: "% of projects",
        direction: null,
        milestones: [],
      },
      startDate: "2026-12-02",
      endDate: "2027-12-01",
      description: null,
    },
  ],
} as unknown as EmployeePlanDto;

vi.mock("@repo/api", async (original) => ({
  ...(await original<typeof Api>()),
  createPlatformApiClient: () => ({}),
  createPerformanceApi: () => api,
}));
vi.mock("@repo/api/query", () => ({
  useApiQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useApiQuery: (key: readonly unknown[]) => ({
    data: String(key).includes("map")
      ? { nodes: [] }
      : String(key).includes("development")
        ? { goals: [] }
        : plan,
    error: null,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useApiMutation: (fn: (args: unknown) => Promise<unknown>) => ({
    mutateAsync: fn,
    isLoading: false,
  }),
}));

describe("a team member's plan in its panel (B-754)", () => {
  it("approves at once and says so where the buttons were", async () => {
    const onDecided = vi.fn();
    render(
      <PlanPanel
        cycleId="c1"
        planId="p1"
        onClose={vi.fn()}
        onDecided={onDecided}
      />
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Approve/ }));
    });
    expect(api.approvePlan).toHaveBeenCalledWith("c1", "p1", 5);
    expect(onDecided).toHaveBeenCalled();
    expect(screen.getByText("Approved, Aicha is told")).toBeTruthy();
  });

  it("sends the plan back only with a note, written in the panel", async () => {
    render(
      <PlanPanel cycleId="c1" planId="p1" onClose={vi.fn()} sendingBack />
    );
    const send = screen.getByRole("button", { name: "Send back to Aicha" });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("What should Aicha change?"), {
      target: { value: "Give the estimates goal a number" },
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Send back to Aicha" })
      );
    });
    expect(api.returnPlan).toHaveBeenCalledWith("c1", "p1", {
      feedback: "Give the estimates goal a number",
      changeRequests: [],
      expectedVersion: 5,
    });
    expect(screen.getByText("Sent back to Aicha")).toBeTruthy();
  });
});
