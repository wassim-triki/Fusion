import { describe, expect, it } from "vitest";
import { canAccessPlatform, canAccessCorePeople, canAccessCoreSettings, canAccessCoreSetup, canAccessCoreTeam, canAccessOwnCoreProfile, canSeeCorePeopleNavigation, canSeeCoreSettingsNavigation, canSeeCoreSetupNavigation, canManageCoreAccessProfiles, canViewCoreOrganization, canManageCoreOrganization } from "../roles";
import type { AuthUser } from "../types";

function makeUser(
  roles: string[],
  employeeId?: string | null,
  effectivePermissions: AuthUser["effectivePermissions"] = []
): AuthUser {
  return {
    userId: "user-1",
    tenantId: "tenant-1",
    email: "user@example.com",
    fullName: "Test User",
    roles,
    employeeId,
    accessProfiles: [],
    effectivePermissions,
  };
}

function grant(
  permissionKey: string,
  scope: AuthUser["effectivePermissions"][number]["scope"]
): AuthUser["effectivePermissions"][number] {
  return {
    permissionKey,
    scope,
    label: permissionKey,
    group: "Test",
    helperText: null,
    allowedScopes: [scope],
  };
}

describe("role helpers", () => {
  it("authorizes Organization only from tenant-scoped canonical grants", () => {
    const viewer = makeUser([], null, [
      grant("core.organization.view", "Tenant"),
    ]);
    const manager = makeUser([], null, [
      grant("core.organization.manage", "Tenant"),
    ]);
    const orgUnitManager = makeUser([], null, [
      grant("core.organization.manage", "OrgUnit"),
    ]);
    const legacy = makeUser(["HRAdmin"], null, [
      grant("core.structure.manage", "Tenant"),
      grant("core.orgchart.view", "Tenant"),
      grant("core.setup.manage", "Tenant"),
    ]);
    const platformOnly = makeUser(["PlatformAdmin"]);

    expect(canViewCoreOrganization(viewer)).toBe(true);
    expect(canManageCoreOrganization(viewer)).toBe(false);
    expect(canViewCoreOrganization(manager)).toBe(true);
    expect(canManageCoreOrganization(manager)).toBe(true);
    expect(canViewCoreOrganization(orgUnitManager)).toBe(false);
    expect(canManageCoreOrganization(orgUnitManager)).toBe(false);
    expect(canViewCoreOrganization(legacy)).toBe(false);
    expect(canManageCoreOrganization(legacy)).toBe(false);
    expect(canViewCoreOrganization(platformOnly)).toBe(false);
    expect(canManageCoreOrganization(platformOnly)).toBe(false);
    expect(canViewCoreOrganization(null)).toBe(false);
  });

  it("does not turn Platform authority into customer workspace access", () => {
    const user = makeUser(["PlatformAdmin"]);

    expect(canAccessPlatform(user)).toBe(true);
    expect(canAccessCorePeople(user)).toBe(false);
    expect(canAccessCoreSettings(user)).toBe(false);
    expect(canAccessCoreSetup(user)).toBe(false);
    expect(canAccessCoreTeam(user)).toBe(false);
    expect(canAccessOwnCoreProfile(user)).toBe(false);
  });

  it("does not manufacture Core access from combined role names", () => {
    const user = makeUser(["PlatformAdmin", "HRAdmin"]);

    expect(canAccessPlatform(user)).toBe(true);
    expect(canAccessCorePeople(user)).toBe(false);
    expect(canAccessCoreSettings(user)).toBe(false);
    expect(canAccessCoreSetup(user)).toBe(false);
    expect(canSeeCorePeopleNavigation(user)).toBe(false);
    expect(canSeeCoreSettingsNavigation(user)).toBe(false);
    expect(canSeeCoreSetupNavigation(user)).toBe(false);
  });

  it("blocks unlinked managers from team scope", () => {
    const user = makeUser(["Manager"]);

    expect(canAccessOwnCoreProfile(user)).toBe(false);
    expect(canAccessCoreTeam(user)).toBe(false);
  });

  it("does not give platform admins tenant settings or profile management", () => {
    const user = makeUser(["PlatformAdmin"]);

    expect(canAccessCoreSettings(user)).toBe(false);
    expect(canManageCoreAccessProfiles(user)).toBe(false);
    expect(canSeeCoreSettingsNavigation(user)).toBe(false);
  });
});
