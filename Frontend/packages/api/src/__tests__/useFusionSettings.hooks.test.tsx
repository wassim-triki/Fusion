import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useStagedSettings } from "../react/useStagedSettings";

afterEach(() => window.sessionStorage.clear());

describe("useStagedSettings", () => {
  const saved = { version: 3, selfAssessmentDueDays: 14, managerAssessmentDueDays: 7, bands: { lowTop: 2, midTop: 3 } };

  it("saves an edit by itself a moment after the last change, and holds the next until the saved values return", async () => {
    const save = vi.fn(async () => undefined);
    const { result, rerender } = renderHook(({ current }) => useStagedSettings(current, save, { ignore: ["version"] }), {
      initialProps: { current: saved },
    });
    act(() => result.current.update((draft) => ({ ...draft, managerAssessmentDueDays: 10 })));
    expect(result.current.pending).toBe(true);
    await waitFor(() => expect(save).toHaveBeenCalledWith({ ...saved, managerAssessmentDueDays: 10 }));
    await waitFor(() => expect(result.current.savedCount).toBe(1));
    act(() => result.current.update((draft) => ({ ...draft, selfAssessmentDueDays: 21 })));
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(save).toHaveBeenCalledOnce();
    rerender({ current: { ...saved, version: 4, managerAssessmentDueDays: 10 } });
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save).toHaveBeenLastCalledWith({ ...saved, managerAssessmentDueDays: 10, selfAssessmentDueDays: 21 });
  });
});
