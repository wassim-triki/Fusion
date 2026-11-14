import { describe, expect, it } from "vitest";
import type { OrgChartDto, OrgChartPersonDto } from "@repo/api";
import { buildOrganizationHierarchy } from "./hierarchy";
import { staffingFrom, structureDayOf } from "./staffing";
import { asteriaHierarchy } from "../test/fixtures";

const model = buildOrganizationHierarchy(asteriaHierarchy);
const person = (key: string, unit: string, managerKey: string | null, totalCount = 0) =>
  ({ employeeKey: key, unit: { id: unit, name: unit, divisionId: null, divisionName: null }, managerKey, totalCount }) as unknown as OrgChartPersonDto;
const chart = {
  people: [
    person("sami", "asteria", null, 4),
    person("ines", "consulting", "sami", 3),
    person("omar", "technology", "ines", 1),
    person("lina", "data-ai", "omar"),
    person("hedi", "consulting", "ines"),
  ],
  openRoles: [{ id: "r1", unit: { id: "data-ai", name: "", divisionId: null, divisionName: null } }],
} as unknown as OrgChartDto;

describe("staffing from the dated chart (B-420)", () => {
  it("counts each unit's people with those under it, its direct people, its head and its open roles", () => {
    const staffing = staffingFrom(model, chart, true);
    expect(staffing.get("asteria")).toMatchObject({ people: 5, direct: 1, openRoles: 1 });
    expect(staffing.get("asteria")?.head?.employeeKey).toBe("sami");
    expect(staffing.get("consulting")).toMatchObject({ people: 4, direct: 2, openRoles: 1 });
    expect(staffing.get("consulting")?.head?.employeeKey).toBe("ines");
    // Omar reports outside Technology, so he heads it, though Lina is placed below.
    expect(staffing.get("technology")?.head?.employeeKey).toBe("omar");
    expect(staffing.get("commercial")).toMatchObject({ people: 0, direct: 0, head: null, openRoles: 0 });
  });

  it("leaves heads out for viewers who don't see the whole chart", () => {
    expect(staffingFrom(model, chart, false).get("consulting")?.head).toBeNull();
  });

  it("reads each day's hierarchy on the last day the structure changed", () => {
    const days = ["2025-01-01", "2026-03-10", "2026-09-01"];
    expect(structureDayOf(days, "2026-05-02")).toBe("2026-03-10");
    expect(structureDayOf(days, "2026-09-01")).toBe("2026-09-01");
    expect(structureDayOf(days, "2027-01-01")).toBe("2026-09-01");
    expect(structureDayOf(days, "2024-06-01")).toBe("2024-06-01");
    expect(structureDayOf(undefined, "2026-05-02")).toBe("2026-05-02");
  });
});
