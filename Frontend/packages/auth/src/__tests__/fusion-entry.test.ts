import { describe, expect, it } from "vitest";
import type { EffectivePermissionGrantDto } from "@repo/api";
import { canEnterPerformance } from "../customer-workspace-access";
import { makeAuthUser } from "./helpers";

function grant(permissionKey: string, scope: EffectivePermissionGrantDto["scope"] = "Self"): EffectivePermissionGrantDto {
  return { permissionKey, scope, label: permissionKey, group: "Performance", helperText: null, allowedScopes: [scope] };
}

const participant = makeAuthUser({
  moduleEntitlements: ["CoreHR", "Performance"],
  effectivePermissions: [grant("performance.objective.self.manage"), grant("core.profile.self.view")],
});

describe("canEnterPerformance", () => {
  it("allows an entitled tenant user holding a Performance entry permission", () => {
    expect(canEnterPerformance(participant)).toBe(true);
    expect(
      canEnterPerformance({ ...participant, effectivePermissions: [grant("performance.cycle.view", "Tenant")] }),
    ).toBe(true);
  });

  it("refuses without the Performance entitlement", () => {
    expect(canEnterPerformance({ ...participant, moduleEntitlements: ["CoreHR"] })).toBe(false);
  });

  it("refuses without a Performance entry permission", () => {
    expect(canEnterPerformance({ ...participant, effectivePermissions: [grant("core.profile.self.view")] })).toBe(false);
  });

  it("refuses a platform administrator and a session without a tenant", () => {
    expect(canEnterPerformance({ ...participant, roles: ["PlatformAdmin"] })).toBe(false);
    expect(canEnterPerformance({ ...participant, tenantId: null })).toBe(false);
    expect(canEnterPerformance(null)).toBe(false);
  });
});
