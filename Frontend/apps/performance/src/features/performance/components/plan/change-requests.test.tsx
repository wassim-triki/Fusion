// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PlanChangeRequestDto } from "@repo/api";
import { OwnerChangeRequest } from "./change-requests";

const request = (overrides: Partial<PlanChangeRequestDto> = {}): PlanChangeRequestDto => ({
  id: "r1", objectiveId: "o1", objectiveTitle: "Ship the gateway", text: "Make this measurable", state: "Addressed",
  reply: "Target is now 99.9% uptime", addressedAt: "2026-10-13T09:00:00Z", objectiveChanged: true, ...overrides,
});

describe("change requests", () => {
  it("lets the owner mark a request addressed with a reply", async () => {
    const onAddress = vi.fn(async () => true);
    render(<OwnerChangeRequest request={request({ state: "Open", reply: null })} reviewerName="Karim Haddad" decidedAt="2026-10-12T09:00:00Z" canAddress onAddress={onAddress} />);
    expect(screen.getByText("Karim Haddad asked for a change")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Mark addressed/ }));
    fireEvent.change(screen.getByLabelText(/Reply/), { target: { value: "Done" } });
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: /Mark addressed/ }).at(-1)!);
    });
    expect(onAddress).toHaveBeenCalledWith("Done");
  });
});
