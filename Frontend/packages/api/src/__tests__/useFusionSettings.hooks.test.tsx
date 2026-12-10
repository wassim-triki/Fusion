import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { useFusionSettings } from "../query/useFusionSettings";
import { useStagedSettings } from "../react/useStagedSettings";
import { FusionViewerProvider, type FusionViewerState } from "../react/fusion-viewer";
import {
  type FusionSettingsApi,
  type FusionSettingsSection,
} from "../fusion-settings";
import type { FusionNavigationViewer } from "../fusion-navigation";
import { ApiError } from "../types";

const AMIRA: FusionNavigationViewer = {
  userId: "u-amira",
  tenantId: "t-carthage",
  fullName: "Amira Khelifi",
  employeeId: "e-amira",
  accountLabel: "Tenant Administrator",
  moduleEntitlements: ["CoreHR", "Performance"],
  enterableModules: ["core", "performance"],
  canOpenOwnProfile: true,
};

function section(id: string, access: "view" | "manage", path = `/core/settings/${id}`): FusionSettingsSection {
  return { id, label: id, order: 1, path, access, lastChange: null };
}

function wrapper(state: FusionViewerState) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={client}>
        <FusionViewerProvider value={state}>{children}</FusionViewerProvider>
      </QueryClientProvider>
    );
  };
}

function api(overrides: Partial<FusionSettingsApi> = {}): FusionSettingsApi {
  return {
    getSections: vi.fn(async (module) =>
      module === "core"
        ? [section("company", "manage")]
        : [section("rating-scale", "view", "/performance/settings/rating-scale")],
    ),
    getNotificationPreferences: vi.fn(),
    updateNotificationPreferences: vi.fn(),
    getFieldVisibility: vi.fn(),
    getNotificationDefaults: vi.fn(),
    updateNotificationDefaults: vi.fn(),
    ...overrides,
  };
}

afterEach(() => window.sessionStorage.clear());

describe("useFusionSettings", () => {
  it("puts You first, then each module with sections, marking view-only groups", async () => {
    const { result } = renderHook(() => useFusionSettings({ api: api() }), {
      wrapper: wrapper({ viewer: AMIRA, isLoading: false }),
    });
    await waitFor(() => expect(result.current.groups.every((group) => group.status === "ready")).toBe(true));
    expect(result.current.groups.map((group) => group.key)).toEqual(["you", "core", "performance"]);
    expect(result.current.groups[0]!.sections.map((s) => s.label)).toEqual(["settings.preferences", "settings.notifications"]);
    // @repo/ds message keys: the sidebar shows them in the person's language.
    expect(result.current.groups[0]!.label).toBe("settings.you");
    expect(result.current.groups[1]!.viewOnly).toBe(false);
    expect(result.current.groups[2]!.viewOnly).toBe(true);
  });

  it("hides a module with no sections for the person", async () => {
    const { result } = renderHook(() => useFusionSettings({ api: api({ getSections: vi.fn(async () => []) }) }), {
      wrapper: wrapper({ viewer: AMIRA, isLoading: false }),
    });
    await waitFor(() => expect(result.current.groups).toHaveLength(1));
    expect(result.current.groups[0]!.key).toBe("you");
  });

  it("gives a platform administrator Preferences only and asks no module", () => {
    const getSections = vi.fn();
    const { result } = renderHook(() => useFusionSettings({ api: api({ getSections }) }), {
      wrapper: wrapper({
        viewer: { ...AMIRA, tenantId: null, moduleEntitlements: [], enterableModules: [] },
        isLoading: false,
      }),
    });
    expect(result.current.groups.map((group) => group.sections.map((s) => s.id))).toEqual([["preferences"]]);
    expect(getSections).not.toHaveBeenCalled();
  });
});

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

  it("maps a 409 to the conflict, and reload drops the edit", async () => {
    const onReload = vi.fn();
    const save = vi.fn(async () => {
      throw new ApiError(409, "Conflict", ["This changed since you opened it."], null);
    });
    const { result } = renderHook(() => useStagedSettings(saved, save, { onReload }));
    act(() => result.current.update((draft) => ({ ...draft, selfAssessmentDueDays: 21 })));
    act(() => result.current.saveOn.onKeyDown({ key: "Enter" } as never));
    await waitFor(() => expect(result.current.conflict).toBe(true));
    expect(result.current.draft?.selfAssessmentDueDays).toBe(21);
    act(() => result.current.reload());
    expect(result.current.conflict).toBe(false);
    expect(result.current.pending).toBe(false);
    expect(onReload).toHaveBeenCalledOnce();
  });
});
