import { describe, expect, it } from "vitest";
import { fusionRecentStorageKey, readRecentRecords, rememberRecentRecord, visibleFusionModules } from "../fusion-navigation";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

describe("visibleFusionModules", () => {
  it("offers Core HR and Performance only when entitled and enterable; the rest when entitled", () => {
    const keys = (entitlements: string[], enterable: ("core" | "performance")[]) =>
      visibleFusionModules({ moduleEntitlements: entitlements, enterableModules: enterable }).map((m) => m.key);

    expect(keys(["CoreHR", "Performance"], ["core", "performance"])).toEqual(["core", "performance"]);
    expect(keys(["CoreHR", "Learning", "Recruitment", "Interview"], ["core"])).toEqual([
      "core",
      "learning",
      "recruitment",
      "interview",
    ]);
    expect(keys(["CoreHR"], ["core", "performance"])).not.toContain("performance");
    expect(keys(["CoreHR", "Performance"], ["performance"])).not.toContain("core");
    expect(visibleFusionModules(null)).toEqual([]);
  });
});

describe("recent records", () => {
  const viewer = { tenantId: "t1", userId: "u1" };
  const key = fusionRecentStorageKey(viewer, "performance");

  it("keys by tenant, person and module", () => {
    expect(key).toBe("fusion:recent:t1:u1:performance");
    expect(fusionRecentStorageKey({ tenantId: "t1", userId: "u2" }, "performance")).not.toBe(key);
  });

  it("another person on the same browser sees nothing of the first", () => {
    const storage = memoryStorage();
    rememberRecentRecord(storage, key, { label: "Plan", kind: "Plan", href: "/performance/plan" });
    expect(readRecentRecords(storage, fusionRecentStorageKey({ tenantId: "t1", userId: "u2" }, "performance"))).toEqual([]);
  });
});
