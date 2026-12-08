import { describe, expect, it } from "vitest";
import type {
  FrontPagePersonDto,
  FrontPageSpanDto,
} from "@repo/api";
import {
  departmentLead,
  frontEvents,
  groupPeople,
  peopleOn,
  yearBefore,
  type FrontPerson,
} from "./front-page";

const person = (
  key: string,
  department = "Engineering"
): FrontPerson => ({
  employeeKey: key,
  name: key,
  photoUrl: null,
  job: "Engineer",
  place: "Tunis",
  firstDay: "2010-02-01",
  departmentId: department,
  department,
  parent: null,
  managerKey: null,
});
const a = person("Ada"),
  b = { ...person("Bo"), managerKey: "Ada" },
  c = person("Cy", "People");
const stretch = (
  { employeeKey: _k, name: _n, photoUrl: _p, ...details }: FrontPerson,
  from: string,
  to: string | null = null
): FrontPageSpanDto => ({ from, to, ...details });
const dto = (p: FrontPerson, spans: FrontPageSpanDto[]): FrontPagePersonDto => ({
  employeeKey: p.employeeKey,
  name: p.name,
  photoUrl: p.photoUrl,
  spans,
});
const people = [
  dto(a, [stretch(a, "2010-02-01")]),
  dto(b, [
    stretch(b, "2025-01-15", "2026-01-03"),
    stretch(
      { ...b, departmentId: "People", department: "People" },
      "2026-01-03",
      "2026-01-10"
    ),
  ]),
  dto(c, [stretch(c, "2026-01-03")]),
];

describe("Front-page history", () => {
  it("scrubs exact boundaries and does not invent people before the first day", () => {
    expect(peopleOn(people, "2010-01-31")).toEqual([]);
    expect(peopleOn(people, "2025-01-14")).toEqual([a]);
    expect(peopleOn(people, "2025-01-15")).toEqual([a, b]);
    expect(peopleOn(people, "2026-01-10")).toEqual([a, c]);
    expect(yearBefore("2024-02-29")).toBe("2023-02-28");
  });
  it("derives joins, department moves and exclusive-end last days without duplicating unchanged months", () => {
    expect(
      frontEvents(people).map((e) => [e.person.name, e.kind, e.date])
    ).toEqual([
      ["Ada", "joins", "2010-02-01"],
      ["Bo", "joins", "2025-01-15"],
      ["Bo", "moves", "2026-01-03"],
      ["Cy", "joins", "2026-01-03"],
      ["Bo", "leaves", "2026-01-09"],
    ]);
  });
  it("keeps people regrouping at the selected date and finds the lead by the actual manager links", () => {
    expect(
      groupPeople([a, b, c], "department", "2026-01-01").map((g) => [
        g.label,
        g.people.length,
      ])
    ).toEqual([
      ["Engineering", 2],
      ["People", 1],
    ]);
    expect(
      groupPeople([a, { ...b, place: "Sfax" }], "place", "2026-01-01")
    ).toHaveLength(2);
    expect(
      groupPeople(
        [{ ...a, firstDay: "2025-07-01" }, b],
        "time",
        "2026-01-01"
      ).map((g) => g.key)
    ).toEqual(["underOne", "fivePlus"]);
    expect(departmentLead([b, a])?.employeeKey).toBe("Ada");
  });
});
