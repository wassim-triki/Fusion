import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, type AuthUser } from "@repo/auth";
import { IntlTestProvider } from "@repo/ds/testing";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "@repo/auth/messages/en.json";
import { englishMessages } from "@/i18n/messages";
import { PlatformAccessBoundary } from "./platform-access-boundary";

const route = vi.hoisted(() => ({ pathname: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
const viewer: AuthUser = {
  userId: "test-viewer",
  tenantId: null,
  tenantMembershipId: "membership-1",
  moduleEntitlements: [],
  email: "viewer@example.test",
  fullName: "Test Viewer",
  roles: ["PlatformAdmin"],
  employeeId: null,
  accessProfiles: [],
  effectivePermissions: [],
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

describe("platform loading admission and hydration", () => {
  it(
    "never mounts protected queries for a denied session",
    async () => {
      route.pathname = "/platform";
      store({ ...viewer, roles: ["Employee"], tenantId: "tenant-1" });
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
            <PlatformAccessBoundary>
              <ProtectedPage />
            </PlatformAccessBoundary>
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
