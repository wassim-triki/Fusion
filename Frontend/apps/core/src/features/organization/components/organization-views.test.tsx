// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { OrgChartPersonDto, UnitStaffingDto } from "@repo/api";
import { buildOrganizationHierarchy } from "../model/hierarchy";
import { asteriaHierarchy } from "../test/fixtures";
import OrganizationChart from "./organization-chart";
import { OrganizationOutline } from "./organization-outline";

const model = buildOrganizationHierarchy(asteriaHierarchy);

const head = (name: string) => ({ employeeKey: name, displayName: name, initials: "XX", photoUrl: null }) as unknown as OrgChartPersonDto;
const staffing = new Map<string, UnitStaffingDto>([
  ["asteria", { unitId: "asteria", people: 12, direct: 1, head: head("Sami Ben Youssef"), openRoles: 1 }],
  ["consulting", { unitId: "consulting", people: 8, direct: 2, head: head("Ines Chaabane"), openRoles: 0 }],
  ["commercial", { unitId: "commercial", people: 0, direct: 0, head: null, openRoles: 0 }],
]);

function chart(overrides: Partial<Parameters<typeof OrganizationChart>[0]> = {}) {
  const props = {
    model,
    collapsed: new Set<string>(),
    selectedId: null,
    staffing,
    canManage: true,
    readOnly: false,
    onSelect: vi.fn(),
    onToggle: vi.fn(),
    onAddChild: vi.fn(),
    onStageDragMove: vi.fn(),
    ...overrides,
  };
  render(<OrganizationChart {...props} />);
  return props;
}

describe("Structure view", () => {
  it("draws each unit with its head and headcount, and an empty unit without a head", () => {
    chart();
    const consulting = screen.getByRole("button", { name: /^Consulting/ }).closest("[data-unit-id]") as HTMLElement;
    expect(within(consulting).getByText("Ines Chaabane")).toBeInTheDocument();
    expect(within(consulting).getByText("8")).toBeInTheDocument();
    const commercial = screen.getByRole("button", { name: /^Commercial/ }).closest("[data-unit-id]") as HTMLElement;
    expect(within(commercial).getByText("Nobody yet")).toBeInTheDocument();
  });

  it("opens a unit, folds it and adds a unit under it", () => {
    const props = chart();
    fireEvent.click(screen.getByRole("button", { name: /^Consulting/ }));
    expect(props.onSelect).toHaveBeenCalledWith("consulting");
    fireEvent.click(screen.getByRole("button", { name: "Collapse Consulting" }));
    expect(props.onToggle).toHaveBeenCalledWith("consulting");
    fireEvent.click(screen.getByRole("button", { name: "Add child to Consulting" }));
    expect(props.onAddChild).toHaveBeenCalledWith("consulting");
  });

  it("hides what's folded and offers no editing on another date", () => {
    chart({ collapsed: new Set(["consulting"]), readOnly: true });
    expect(screen.queryByRole("button", { name: /^Technology/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Expand Consulting/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add child/ })).not.toBeInTheDocument();
  });
});

describe("List view", () => {
  const person = (key: string, unit: string, managerKey: string | null) =>
    ({ employeeKey: key, displayName: key, photoUrl: null, jobTitle: `${key}'s job`, unit: { id: unit, name: unit, divisionId: null, divisionName: null }, managerKey, totalCount: 0 }) as unknown as OrgChartPersonDto;
  const people = [person("Ines Chaabane", "consulting", null), person("Hedi Mansour", "consulting", "Ines Chaabane")];
  function list(overrides: Partial<Parameters<typeof OrganizationOutline>[0]> = {}) {
    const props = {
      model,
      staffing,
      people,
      collapsed: new Set<string>(["technology"]),
      selectedId: null,
      canMoveUnits: true,
      canMovePeople: true,
      onToggle: vi.fn(),
      onSelect: vi.fn(),
      onMoveUnit: vi.fn(),
      onMovePerson: vi.fn(),
      ...overrides,
    };
    render(<OrganizationOutline {...props} />);
    return props;
  }

  it("lists the units as a tree with each open unit's people under it, and a unit opens", () => {
    const props = list();
    const rows = screen.getAllByRole("listitem").map((row) => row.textContent ?? "");
    expect(rows[0]).toContain("Asteria Group");
    expect(rows[1]).toContain("Consulting");
    expect(rows[1]).toContain("Ines Chaabane");
    expect(rows[2]).toContain("Hedi Mansour");
    expect(rows[3]).toContain("Ines Chaabane's job");
    expect(rows[4]).toContain("Technology");
    // Technology is folded: Data & AI stays hidden.
    expect(screen.queryByText("Data & AI")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Consulting" }));
    expect(props.onSelect).toHaveBeenCalledWith("consulting");
    fireEvent.click(screen.getByRole("button", { name: "Expand Technology" }));
    expect(props.onToggle).toHaveBeenCalledWith("technology");
  });

  it("offers dragging only to those who may move units or people", () => {
    list({ canMoveUnits: false, canMovePeople: false });
    expect(screen.queryByRole("button", { name: /^Drag to move/ })).not.toBeInTheDocument();
  });
});
