import { describe, expect, it } from "vitest";
import type { AuthUser } from "@repo/auth";
import { resolveShellEntryState } from "./shell-entry";

function makeUser(roles: string[], overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    userId: "user-1",
    tenantId: "tenant-1",
    tenantMembershipId: "membership-1",
    moduleEntitlements: ["CoreHR", "Performance"],
    email: "user@example.com",
    fullName: "Test User",
    roles,
    employeeId: null,
    accessProfiles: [],
    effectivePermissions: [],
    ...overrides,
  };
}

describe("resolveShellEntryState", () => {
  it("routes platform administrators to the control plane", () => {
    expect(
      resolveShellEntryState({
        isLoading: false,
        user: makeUser(["PlatformAdmin"], {
          tenantId: null,
          tenantMembershipId: null,
          moduleEntitlements: [],
        }),
      }),
    ).toEqual({ kind: "redirect", destination: "/platform" });
  });

  it("sends a visitor without a session to sign-in, not the no-workspace state", () => {
    expect(resolveShellEntryState({ isLoading: false, user: null })).toEqual({
      kind: "redirect",
      destination: "/auth/signin",
    });
  });

  it("shows the no-workspace state when no entitled module can be entered", () => {
    expect(
      resolveShellEntryState({
        isLoading: false,
        user: makeUser([], { moduleEntitlements: ["CoreHR"] }),
      }),
    ).toEqual({ kind: "no-usable-context" });
  });
});
