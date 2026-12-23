import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@repo/api";
import { performanceFailure, reportPerformanceFailure, recoverPerformanceFailure } from "./performance-failure";
import { toast } from "@repo/ds/toast";

vi.mock("@repo/ds/toast", () => ({ toast: { error: vi.fn(), warning: vi.fn() } }));

describe("Performance failure recovery", () => {
  it("refreshes stale and invalid-state records and treats forbidden content as unavailable", () => {
    const error = (kind: string) => new ApiError(409, "Conflict", ["Server message"], null, { code: "Stable.Code", kind });
    expect(performanceFailure(error("Stale"))).toMatchObject({ refresh: true, message: "This changed since you opened it" });
    expect(performanceFailure(error("InvalidState")).refresh).toBe(true);
    expect(performanceFailure(error("Forbidden"))).toMatchObject({ refresh: true, unavailable: true });
    expect(performanceFailure(error("Validation")).refresh).toBe(false);
    expect(performanceFailure(new Error("Ordinary failure"))).toMatchObject({ refresh: false, kind: null, message: "Ordinary failure" });
  });

  it("says a record changed under you as a notice, not an error (B-456)", () => {
    vi.mocked(toast.error).mockClear();
    reportPerformanceFailure(new ApiError(409, "Conflict", ["Server stale message"], null, { kind: "Stale" }));
    expect(toast.warning).toHaveBeenCalledWith("This changed since you opened it");
    expect(toast.error).not.toHaveBeenCalled();
  });
});


it("awaits the record refresh after stale/invalid/forbidden actions and leaves validation drafts intact", async () => {
  const refresh = vi.fn().mockResolvedValue(undefined);
  for (const kind of ["Stale", "InvalidState", "Forbidden", "Validation"]) {
    await recoverPerformanceFailure(new ApiError(409, "Conflict", [kind], null, { kind }), refresh);
  }
  expect(refresh).toHaveBeenCalledTimes(3);
});
