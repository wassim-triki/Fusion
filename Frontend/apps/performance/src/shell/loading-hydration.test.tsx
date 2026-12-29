import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, type AuthUser } from "@repo/auth";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "@repo/auth/messages/en.json";
import { englishMessages } from "@/i18n/messages";
import { PerformanceWorkspaceAccessBoundary } from "./performance-workspace-access-boundary";

const route = vi.hoisted(() => ({ pathname: "" }));
vi.mock("@repo/api/query", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useCompanyAdministrators: () => ({ isLoading: false, data: undefined }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
const viewer: AuthUser = {
  userId: "test-viewer",
  tenantId: "tenant-1",
  tenantMembershipId: "membership-1",
  moduleEntitlements: ["Performance"],
  email: "viewer@example.test",
  fullName: "Test Viewer",
  roles: ["Employee"],
  employeeId: null,
  accessProfiles: [],
  effectivePermissions: [
    {
      permissionKey: "performance.cycle.view",
      scope: "Tenant",
      label: "",
      group: "",
      helperText: null,
      allowedScopes: ["Tenant"],
    },
  ],
  language: "en",
};
let root: Root | undefined;
let container: HTMLDivElement;
function store(user: AuthUser) {
  localStorage.setItem(
    "ey_hr_auth",
    JSON.stringify({
      user,
      accessToken: "test-access",
      refreshToken: "test-refresh",
      accessTokenExpiration: new Date(Date.now() + 3600000).toISOString(),
    })
  );
}
beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.append(container);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});
afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = undefined;
  container.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("performance loading admission and hydration", () => {
  it.each<Partial<AuthUser>>([
    { tenantId: null },
    { moduleEntitlements: [] },
    { effectivePermissions: [] },
    { roles: ["PlatformAdmin"] },
  ])(
    "never mounts protected queries for a denied session %j",
    async (changes) => {
      route.pathname = "/performance/one-on-ones";
      store({ ...viewer, ...changes });
      const reads = vi.fn();
      function ProtectedPage() {
        reads();
        return <p>Protected tenant record</p>;
      }
      const tree = (
        <IntlTestProvider
          locale="en"
          messages={{ ...dsEn, ...authEn, ...englishMessages }}
        >
          <AuthProvider>
            <PerformanceWorkspaceAccessBoundary>
              <ProtectedPage />
            </PerformanceWorkspaceAccessBoundary>
          </AuthProvider>
        </IntlTestProvider>
      );
      container.innerHTML = renderToString(tree);
      expect(reads).not.toHaveBeenCalled();
      await act(async () => {
        root = hydrateRoot(container, tree);
      });
      expect(reads).not.toHaveBeenCalled();
      expect(container.textContent).not.toContain("Protected tenant record");
    }
  );
});
