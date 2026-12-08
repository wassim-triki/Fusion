import { describe, expect, it } from "vitest";
import type { AuthUser } from "../types";
import { getSidebarAccountLabel } from "../components/sidebar-user-panel";

function user(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    userId: "account-1",
    tenantId: "tenant-1",
    tenantMembershipId: "membership-1",
    moduleEntitlements: ["CoreHR"],
    email: "admin@example.test",
    fullName: "Ada Admin",
    roles: ["Employee"],
    employeeId: null,
    accessProfiles: [],
    effectivePermissions: [],
    ...overrides,
  };
}

const tenantAdministratorProfile = {
  id: "profile-1",
  name: "Administrator",
  type: "System",
  isSystemProtected: true,
};

describe("getSidebarAccountLabel", () => {
  it(
    "labels an administrator without an Employee link truthfully",
    () => {
      expect(
        getSidebarAccountLabel(user({ accessProfiles: [tenantAdministratorProfile] }))
      ).toBe("Administrator");
    }
  );

});
