import { describe, expect, it } from "vitest";
import type { OrgChartDto, OrgChartPersonDto } from "@repo/api";
import {
  buildTree,
  chainOf,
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

  const open = { folded: new Set<string>(), unfolded: new Set<string>() };

  it("opens around someone with their manager, the chain above and a tray for their team", () => {
    const layout = layoutChart(tree, { ...open, view: "focus", focus: "Aicha" });
    expect(layout.root).toBe("Mariam");
    expect(layout.nodes.get("Mariam")?.kind).toBe("focus");
    expect(layout.nodes.get("Sami")?.kind).toBe("chain");
    expect(layout.nodes.get("Amira")?.kind).toBe("chain");
    expect(layout.trays.map(({ id, ids }) => ({ id, ids }))).toEqual([{ id: "Mariam", ids: ["Aicha", "Aymen"] }]);
    expect(layout.nodes.get("Aicha")?.kind).toBe("pc");
    expect(layout.nodes.has("Nour")).toBe(false);
  });

  it("folds the focus root and hides its tray", () => {
    const layout = layoutChart(tree, { ...open, view: "focus", focus: "Aicha", folded: new Set(["Mariam"]) });
    expect(layout.nodes.get("Mariam")?.kind).toBe("focus");
    expect(layout.folded.has("Mariam")).toBe(true);
    expect(layout.trays).toHaveLength(0);
    expect(layout.nodes.has("Aicha")).toBe(false);
  });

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

  it("puts the person a link names first in their team", () => {
    const layout = layoutChart(tree, { ...open, view: "focus", focus: "Aymen", first: "Aymen" });
    expect(layout.trays.find(({ id }) => id === "Mariam")?.ids).toEqual(["Aymen", "Aicha"]);
    expect(layout.nodes.get("Aymen")!.y).toBeLessThan(layout.nodes.get("Aicha")!.y);
  });

  it("counts unloaded people in the manager's +N face", () => {
    const sliced = buildTree({
      ...chart,
      people: chart.people.filter((person) => person.employeeKey !== "Aymen"),
      folded: [{ parentKey: "Mariam", count: 2, loadable: true }],
    });
    const layout = layoutChart(sliced, { ...open, view: "company", focus: null });
    expect(layout.faces.get(moreId("Mariam"))).toMatchObject({ of: "Mariam", rest: 2 });
  });

  it("flags a move waiting for approval without moving the person", () => {
    const pending = buildTree(chart, [], [{ employeeKey: "Nour", date: "2026-11-05", managerKey: "Mariam", by: "Amira" }]);
    expect(pending.flags.get("Nour")).toEqual({ kind: "move", date: "2026-11-05", managerKey: "Mariam", waiting: { by: "Amira" } });
    expect(pending.people.get("Nour")?.managerKey).toBe("Sami");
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
