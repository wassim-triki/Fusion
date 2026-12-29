import { describe, expect, it } from "vitest";
import type { OrgChartDto, OrgChartPersonDto } from "@repo/api";
import { buildTree, chainOf, layoutChart, litLine } from "./org-chart-model";

function person(key: string, managerKey: string | null, division: string | null = "d1", extra: Partial<OrgChartPersonDto> = {}): OrgChartPersonDto {
  return {
    employeeKey: key, displayName: key, initials: key.slice(0, 2).toUpperCase(), jobTitle: `${key} title`,
    unit: { id: `u-${key}`, name: `Unit ${key}`, divisionId: division, divisionName: division ? `Division ${division}` : null },
    workLocation: "Tunis", workEmail: `${key}@example.test`, startYear: 2022, startDate: null, isNew: false, managerKey,
    dottedLineManagerKeys: [], directCount: 0, totalCount: 0, photoUrl: null, ...extra,
  };
}

// Sami leads Amira (who leads Mariam → Aicha, Aymen) and Nour (no reports).
const chart: OrgChartDto = {
  asOf: "2026-10-27", unitLevel: "Division", scope: "Tenant", viewerKey: "Aicha", folded: [], openRoles: [], window: null,
  people: [
    person("Sami", null, null), person("Amira", "Sami"), person("Nour", "Sami", "d2"),
    person("Mariam", "Amira"), person("Aicha", "Mariam"), person("Aymen", "Mariam"),
  ],
};

describe("org chart model", () => {
  const tree = buildTree(chart);

  it("builds the reporting tree and the chain above someone", () => {
    expect(tree.roots).toEqual(["Sami"]);
    expect(tree.kids.get("Sami")).toEqual(["Amira", "Nour"]);
    expect(chainOf(tree, "Aicha")).toEqual(["Sami", "Amira", "Mariam"]);
    expect([...litLine(tree, "Mariam")]).toEqual(["Sami", "Amira", "Mariam"]);
  });

  const open = { folded: new Set<string>(), unfolded: new Set<string>() };

  it("shows the whole company as manager cards with faces and reporting edges", () => {
    const layout = layoutChart(tree, { ...open, view: "company", focus: null });
    expect([...layout.nodes].map(([id, node]) => [id, node.kind])).toEqual([
      ["Sami", "ov"], ["Amira", "ov"], ["Mariam", "ov"],
    ]);
    expect([...layout.faces].map(([id, face]) => [id, face.of])).toEqual([
      ["Nour", "Sami"], ["Aicha", "Mariam"], ["Aymen", "Mariam"],
    ]);
    expect(layout.edges.map(({ from, to }) => [from, to])).toEqual([
      ["Sami", ["Amira"]], ["Amira", ["Mariam"]],
    ]);
  });
});
