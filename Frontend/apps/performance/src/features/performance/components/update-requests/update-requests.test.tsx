import { act, fireEvent, render, screen } from "@testing-library/react";
import { setWriteLock } from "@repo/ds";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UpdateRequestDto } from "@repo/api";
import { RequestBand, RequestUpdateAction } from "./update-requests";

const state = vi.hoisted(() => ({
  requests: [] as UpdateRequestDto[],
  request: { mutateAsync: vi.fn(async () => ({})), isLoading: false, error: null as Error | null },
  withdraw: { mutateAsync: vi.fn(async () => ({})), isLoading: false },
}));
vi.mock("../../api/use-update-requests", () => ({
  useUpdateRequests: () => ({ data: state.requests, isLoading: false }),
  useUpdateRequestMutations: () => ({ request: state.request, withdraw: state.withdraw }),
}));
vi.mock("@/features/performance/api/performance-failure", () => ({ reportPerformanceFailure: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

function request(overrides: Partial<UpdateRequestDto> = {}): UpdateRequestDto {
  return {
    id: "r1",
    cycleId: "c1",
    planId: "p1",
    requestedByEmployeeId: "e-mariam",
    objectiveId: "o1",
    objectiveTitle: "Integrate the vendor API",
    requestedByName: "Karim Haddad",
    requestedAt: "2026-10-02T09:00:00Z",
    note: "Where are we on the sandbox?",
    state: "Open",
    satisfiedAt: null,
    closedAt: null,
    version: 4,
    ...overrides,
  };
}

describe("update requests", () => {
  beforeEach(() => {
    state.requests = [];
    state.request.mutateAsync.mockClear();
    state.withdraw.mutateAsync.mockClear();
  });

  it("shows the owner who asked, when and why", () => {
    render(<RequestBand request={request()} />);
    expect(screen.getByText("Karim Haddad asked for an update")).toBeTruthy();
    expect(screen.getByText("Where are we on the sandbox?")).toBeTruthy();
    expect(screen.getByText("Recording progress answers it.")).toBeTruthy();
  });

  it("offers the requester a request, then Withdraw once asked", () => {
    const { rerender } = render(<RequestUpdateAction cycleId="c1" planId="p1" personName="Nour" objective={{ id: "o1", title: "Integrate the vendor API" }} />);
    expect(screen.getByRole("button", { name: /Request update/ })).toBeTruthy();

    state.requests = [request()];
    rerender(<RequestUpdateAction cycleId="c1" planId="p1" personName="Nour" objective={{ id: "o1", title: "Integrate the vendor API" }} />);
    expect(screen.queryByRole("button", { name: /Request update/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw" }));
    expect(state.withdraw.mutateAsync).toHaveBeenCalledWith({ requestId: "r1", expectedVersion: 4 });
  });

  it("keeps Request update greyed while seeing Fusion as someone (B-220)", () => {
    act(() => setWriteLock("You're seeing Fusion as Nour, so nothing can be changed"));
    render(<RequestUpdateAction cycleId="c1" planId="p1" personName="Nour" objective={{ id: "o1", title: "Integrate the vendor API" }} />);
    expect((screen.getByRole("button", { name: /Request update/ }) as HTMLButtonElement).disabled).toBe(true);
    act(() => setWriteLock(null));
  });
});
