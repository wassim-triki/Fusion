// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { EmployeePlanDto, PlanGoalChangeDto } from "@repo/api";
import { PlanDecision } from "./plan-decision";
import { changeWords } from "./plan-panel";

const review = vi.hoisted(() => ({
  returnForRevision: { mutateAsync: vi.fn(async () => ({})), isLoading: false },
  approve: { mutateAsync: vi.fn(async () => ({})), isLoading: false },
  exceptionalApprove: { mutateAsync: vi.fn(async () => ({})), isLoading: false },
}));
vi.mock("../../api/use-performance", () => ({ usePlanReviewMutations: () => review }));
vi.mock("../../api/performance-failure", () => ({ performanceFailure: () => ({}), reportPerformanceFailure: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

const plan = { id: "p1", cycleId: "c1", version: 5, cycleName: "FY2027", objectives: [] } as unknown as EmployeePlanDto;

describe("deciding on a team member's plan in the panel (D-109)", () => {
  it("sends the plan back only with a note, and sends the note", async () => {
    render(<PlanDecision plan={plan} firstName="Aicha" onApproved={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Send back with a note" }));
    const send = screen.getByRole("button", { name: "Send back to Aicha" });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("What should Aicha change?"), { target: { value: "Give the estimates goal a number" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send back to Aicha" }));
    });
    expect(review.returnForRevision.mutateAsync).toHaveBeenCalledWith({ feedback: "Give the estimates goal a number", changeRequests: [], expectedVersion: 5 });
  });

  it("approves at once and confirms where the buttons were", async () => {
    const onApproved = vi.fn();
    render(<PlanDecision plan={plan} firstName="Aicha" onApproved={onApproved} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Approve the plan/ }));
    });
    expect(review.approve.mutateAsync).toHaveBeenCalledWith(5);
    expect(onApproved).toHaveBeenCalled();
  });

  it("says what changed on a goal since the send-back", () => {
    const t = (key: string, values?: Record<string, string>) => (values ? `${key}:${values.before}>${values.after}` : key);
    const change = (c: Partial<PlanGoalChangeDto>): PlanGoalChangeDto => ({ objectiveId: "o1", title: "Goal", kind: "changed", fields: [], ...c });
    expect(changeWords(change({ kind: "added" }), t)).toBe("chgAdded");
    expect(changeWords(change({ fields: [{ field: "measure", before: null, after: "From 40% to 80%" }] }), t)).toBe("chgMeasure");
    expect(changeWords(change({ fields: [{ field: "weight", before: "30%", after: "35%" }] }), t)).toBe("chgWeight:30%>35%");
  });
});
