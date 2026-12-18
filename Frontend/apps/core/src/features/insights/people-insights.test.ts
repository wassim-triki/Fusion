import { describe, expect, it } from "vitest";
import type { FrontPageDto } from "@repo/api";
import { peopleYear } from "./people-year";

const span = (from: string, to: string | null = null, department = "Site Supervision") => ({
  from, to, job: "Engineer", place: "Tunis", firstDay: from, departmentId: null, department, parent: "Project Delivery", managerKey: null,
});

const data = {
  today: "2026-11-12",
  firstDate: "2024-03-01",
  lastDate: "2026-11-12",
  openRoles: [],
  people: [
    { employeeKey: "A", name: "Aicha", photoUrl: null, spans: [span("2024-03-01")] },
    { employeeKey: "B", name: "Mariam", photoUrl: null, spans: [span("2026-07-15")] },
    // Moved department in October: one stretch ends where the next begins, so she joined once.
    { employeeKey: "C", name: "Omar", photoUrl: null, spans: [span("2025-08-01", "2026-10-01"), span("2026-10-01", null, "Project Management")] },
    { employeeKey: "D", name: "Sami", photoUrl: null, spans: [span("2022-01-10", "2026-05-01")] },
  ],
} as unknown as FrontPageDto;

describe("Insights › People", () => {
  it("reads the year's joiners, leavers and moves off the dated stretches, a move not counted as joining", () => {
    const year = peopleYear(data, 2026);
    expect(year.atStart).toBe(3);
    expect(year.here.map((p) => p.name).sort()).toEqual(["Aicha", "Mariam", "Omar"]);
    expect(year.joined.map((j) => j.person.name)).toEqual(["Mariam"]);
    expect(year.left.map((l) => l.person.name)).toEqual(["Sami"]);
    expect(year.moves).toMatchObject([{ kind: "team", person: { name: "Omar", department: "Project Management" } }]);
    expect(year.steps.map((s) => s.count)).toEqual([2, 3]);
    expect(year.groups).toEqual(["Project Delivery"]);
  });
});
