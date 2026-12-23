import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useFusionBell } from "../fusion-bell";

const mocks = vi.hoisted(() => ({ modules: [] as string[], post: vi.fn(async () => ({})) }));

vi.mock("../auth-context", () => ({
  useAuth: () => ({
    user: {
      tenantId: "t",
      roles: ["Employee"],
      accessProfiles: [],
      moduleEntitlements: ["CoreHR", "Performance"],
      effectivePermissions: [
        { permissionKey: "performance.objective.self.manage", scope: "Self" },
        { permissionKey: "core.profile.self.view", scope: "Self" },
      ],
    },
  }),
}));
vi.mock("../notification-alerts", () => ({ useNotificationAlerts: () => ({ alerts: { popups: true, sound: true } }) }));
vi.mock("@repo/api", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  createPlatformApiClient: () => ({ post: mocks.post }),
}));
vi.mock("@repo/api/query", () => ({
  usePhotos: () => new Map(),
  useReactToPraise: () => ({ mutateAsync: vi.fn(async () => ({})) }),
  useFusionWork: () => ({
    items: [
      {
        id: "performance:plan-decision:p1",
        module: "performance",
        kind: "plan-decision",
        title: "Nour sent you their plan",
        href: "/performance/plans/p1",
        waitingSince: "2026-12-20T09:00:00Z",
        subject: { displayName: "Nour Ben Ali" },
        decision: { approvePath: "/plans/p1/approve", declinePath: null, approved: { title: "Plan approved" } },
      },
      { id: "performance:cycle-end:c", module: "performance", kind: "cycle-end", title: "The year ends", href: "/performance/cycles/c" },
    ],
  }),
  useFusionNotifications: (modules: string[]) => {
    mocks.modules = modules;
    return {
      items: [
        { id: "n1", module: "performance", kind: "PlanSubmitted", title: "Nour sent you their plan", occurredAt: "2026-12-20T09:00:00Z", href: "/performance/plans/p1", readAt: null },
        { id: "n2", module: "performance", kind: "PraiseReceived", title: "Hana praised you", occurredAt: "2026-12-20T08:00:00Z", href: "/performance/feedback", readAt: null },
      ],
      unreadCount: 2,
      modules: [{ key: "performance", label: "Performance", status: "ready" }],
      arrival: null,
      markRead: vi.fn(async () => {}),
      markAllRead: vi.fn(),
      refresh: vi.fn(),
    };
  },
}));

describe("useFusionBell", () => {
  it("puts what waits on the person first, answers it in place and doesn't list its notification twice", async () => {
    const { result } = renderHook(() => useFusionBell(vi.fn()));
    expect(result.current.props.waiting.map((entry) => entry.title)).toEqual(["Nour sent you their plan"]);
    expect(result.current.props.items.map((item) => item.id)).toEqual(["n2"]);
    result.current.props.waiting[0]!.buttons[0]!.onClick();
    await vi.waitFor(() => expect(mocks.post).toHaveBeenCalledWith("/performance/plans/p1/approve", {}));
  });
});
