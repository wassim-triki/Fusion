// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ChangeRequestDto } from "@repo/api";

const { approve, decline } = vi.hoisted(() => ({ approve: vi.fn().mockResolvedValue({}), decline: vi.fn().mockResolvedValue({}) }));
const request: ChangeRequestDto = {
  id: "r1", kind: "JobChange", status: "Pending",
  person: { employeeId: "a", employeeKey: "AICHA", displayName: "Aicha Bouazizi", jobTitle: "Senior Software Engineer", unit: "Engineering" },
  requestedBy: { employeeId: "m", displayName: "Mariam Gharbi" }, requestedAt: "2026-11-12T08:00:00Z", effectiveDate: "2026-12-01",
  types: ["job"], description: "Aicha has led the platform migration since June.", note: null, reasonId: null, reason: null,
  change: {
    managerFrom: null, managerTo: null, managerChanged: false, unitFromId: null, unitFrom: null, unitToId: null, unitTo: null,
    titleFrom: "Senior Software Engineer", titleTo: "Lead Software Engineer", locationFrom: null, locationTo: null,
    unitChanged: false, titleChanged: true, locationChanged: false, teamOutcome: null, teamCount: 0, teamManager: null,
    reassigned: null, dottedLinesEnded: null, lastDay: null, isHire: false, employmentType: null, isReportingOnly: false,
  },
  address: null, decidedBy: null, decidedAt: null, declineReason: null, appliedChangeId: null,
  canDecide: true, canWithdraw: false, stale: null,
};

vi.mock("next/navigation", () => ({
  usePathname: () => "/changes",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/features/people/changes/use-changes", () => ({
  useChangeRights: () => ({ approve: true, employeeId: "me" }),
  useChangeRequests: (status: string) => ({ data: status === "pending" ? [request] : [] }),
  useChangeRequest: () => ({ data: undefined }),
  useRequestDecisions: () => ({
    approve: { isLoading: false, mutateAsync: approve },
    decline: { isLoading: false, mutateAsync: decline },
    withdraw: { isLoading: false, mutateAsync: vi.fn() },
  }),
}));

import { ChangesPage } from "./changes-page";

describe("changes and approvals", () => {
  it("answers a request in its card: approve says when it applies, decline asks why in place", () => {
    render(<ChangesPage />);
    expect(screen.getByText("Aicha Bouazizi becomes Lead Software Engineer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Approve, applies/ }));
    expect(approve).toHaveBeenCalledWith("r1");

    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    const tell = screen.getByRole("button", { name: "Decline and tell Mariam why" });
    expect(tell).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Why not?"), { target: { value: "After the review" } });
    fireEvent.click(tell);
    expect(decline).toHaveBeenCalledWith({ id: "r1", reason: "After the review" });
  });
});
