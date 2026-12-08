import { describe, expect, it } from "vitest";
import type { OrgChartDto, OrgChartPersonDto } from "@repo/api";
import {
  G,
  buildTree,
  chainOf,
  isMore,
  layoutChart,
  litLine,
  moreId,
  searchPeople,
} from "./org-chart-model";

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

  it("opens around you: the chain as pills above your manager's card, the team on the spine", () => {
    const layout = layoutChart(tree, { view: "focus", focus: "Aicha", folded: new Set(), unfolded: new Set() });
    expect(layout.root).toBe("Mariam");
    expect(layout.nodes.get("Sami")?.kind).toBe("chain");
    expect(layout.nodes.get("Amira")?.kind).toBe("chain");
    const mariam = layout.nodes.get("Mariam")!;
    const aicha = layout.nodes.get("Aicha")!;
    const aymen = layout.nodes.get("Aymen")!;
    expect(mariam.kind).toBe("lead");
    // Two people sit in two columns either side of the spine, on one row.
    expect(aicha.y).toBe(aymen.y);
    expect(aymen.x - (aicha.x + aicha.w)).toBe(G.SP);
    expect(layout.nodes.has("Nour")).toBe(false);
  });

  it("folds sub-teams around a leader until the viewer opens them", () => {
    const folded = layoutChart(tree, { view: "focus", focus: "Sami", folded: new Set(), unfolded: new Set() });
    expect([...folded.folded]).toEqual(["Amira"]);
    expect(folded.nodes.has("Mariam")).toBe(false);
    const open = layoutChart(tree, { view: "focus", focus: "Sami", folded: new Set(), unfolded: new Set(["Amira"]) });
    expect(open.nodes.has("Mariam")).toBe(true);
    expect(open.nodes.get("Sami")?.top).toBe(true);
  });

  it("lays out the whole company with every edge", () => {
    const layout = layoutChart(tree, { view: "company", focus: null, folded: new Set(), unfolded: new Set() });
    expect(layout.nodes.size).toBe(6);
    expect(layout.edges.map((e) => `${e.from}>${e.to}:${e.type}`).sort()).toEqual([
      "Amira>Mariam:tree", "Mariam>Aicha:fish", "Mariam>Aymen:fish", "Sami>Amira:tree", "Sami>Nour:down",
    ]);
  });

  it("counts people outside a manager's slice under the visible person they hang from", () => {
    const sliced = buildTree({ ...chart, scope: "DirectReports", people: chart.people.filter((p) => p.employeeKey !== "Nour"), folded: [{ parentKey: "Sami", count: 1, loadable: false }] });
    expect(sliced.kids.get("Sami")).toEqual(["Amira", moreId("Sami")]);
    const layout = layoutChart(sliced, { view: "company", focus: null, folded: new Set(), unfolded: new Set() });
    expect(layout.nodes.get(moreId("Sami"))?.kind).toBe("more");
    expect(isMore(moreId("Sami"))).toBe(true);
  });

  it("finds people by name, title or unit, names first", () => {
    expect(searchPeople(tree, "ai").map((p) => p.employeeKey)).toEqual(["Aicha"]);
    expect(searchPeople(tree, "unit mariam").map((p) => p.employeeKey)).toEqual(["Mariam"]);
    expect(searchPeople(tree, "  ")).toEqual([]);
  });

  it("brings HR's upcoming joiners in as ghosts and flags the first change coming for each person", () => {
    const joiner = person("Skander", null, "d1", { directCount: 9 });
    const ahead = buildTree(chart, [
      { kind: "Leave", date: "2026-11-30", employeeKey: "Nour", managerKey: null, person: null },
      { kind: "Join", date: "2026-11-17", employeeKey: "Skander", managerKey: "Mariam", person: joiner },
      { kind: "Move", date: "2026-12-01", employeeKey: "Nour", managerKey: "Amira", person: null },
      { kind: "Join", date: "2026-11-20", employeeKey: "Ghost", managerKey: "Nobody", person: person("Ghost", null) },
    ]);
    expect([...ahead.ghosts]).toEqual(["Skander"]);
    expect(ahead.kids.get("Mariam")).toEqual(["Aicha", "Aymen", "Skander"]);
    expect(ahead.flags.get("Skander")).toEqual({ kind: "join", date: "2026-11-17", managerKey: "Mariam" });
    expect(ahead.flags.get("Nour")).toEqual({ kind: "leave", date: "2026-11-30", managerKey: null });
    expect(ahead.people.has("Ghost")).toBe(false);
  });
});
