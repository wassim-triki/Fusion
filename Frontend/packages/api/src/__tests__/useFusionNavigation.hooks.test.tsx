import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { useFusionNavigation } from "../query/useFusionNavigation";
import { FusionViewerProvider, type FusionViewerState } from "../react/fusion-viewer";
import type { FusionAttentionApi, FusionWorkItem } from "../fusion-attention";
import type { FusionNavigationApi, FusionNavigationViewer } from "../fusion-navigation";

const MARIAM: FusionNavigationViewer = {
  userId: "u-mariam",
  tenantId: "t-carthage",
  fullName: "Mariam Gharbi",
  employeeId: "e-mariam",
  accountLabel: "Employee",
  moduleEntitlements: ["CoreHR", "Performance"],
  enterableModules: ["core", "performance"],
  canOpenOwnProfile: true,
};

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

function item(id: string, module: "core" | "performance", section: string | null): FusionWorkItem {
  return { id, module, kind: "k", title: id, href: `/${module}`, section };
}

function attention(overrides: Partial<FusionAttentionApi> = {}): FusionAttentionApi {
  return {
    getWork: vi.fn(async (key) =>
      key === "core"
        ? [item("c1", "core", "/core/people?view=not-signed-in")]
        : [item("p1", "performance", "/performance/team"), item("p2", "performance", "/performance/team")],
    ),
    getNotifications: vi.fn(),
    markNotificationsRead: vi.fn(),
    getUpcoming: vi.fn(async () => []),
    ...overrides,
  };
}

function navigation(overrides: Partial<FusionNavigationApi> = {}): FusionNavigationApi {
  return {
    getMyCard: vi.fn(async () => ({ displayName: "Mariam Gharbi", jobTitle: "VP, Product", orgUnitName: "Product A", photoUrl: null })),
    getTenant: vi.fn(async () => ({ tenantId: "t-carthage", name: "Carthage Digital Group" })),
    ...overrides,
  };
}

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("useFusionNavigation", () => {
  it("offers only modules the tenant has and the person can enter", () => {
    const { result } = renderHook(() => useFusionNavigation(null, [], { api: navigation(), attentionApi: attention() }), {
      wrapper: wrapper({ viewer: { ...MARIAM, moduleEntitlements: ["CoreHR"], enterableModules: ["core"] }, isLoading: false }),
    });
    expect(result.current.modules.map((m) => m.key)).toEqual(["core"]);
  });
});
