import { describe, expect, it } from "vitest";
import type { CompanyMomentDto, FusionWorkItem } from "@repo/api";
import { linePins } from "./home-line";

const iso = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const moment = (kind: CompanyMomentDto["kind"], name: string, offset: number, extra: Partial<CompanyMomentDto> = {}): CompanyMomentDto => ({
  kind, date: iso(offset), employeeId: name, employeeKey: `E-${name.split(" ")[0]}`, displayName: name, jobTitle: null, photoUrl: null, years: null, daysOff: null, ...extra,
});

const change = (offset: number): FusionWorkItem => ({
  id: "core:change-request:1", module: "core", kind: "change-request", title: "Meriem Hamrouni asks to change", context: "Senior Software Engineer",
  dueOn: iso(offset), href: "/core/changes", subject: { displayName: "Meriem Hamrouni", employeeId: "mh" },
});
const words = { years: (n: number) => `${n} years`, back: "Back from leave", joins: "Joins" };

describe("HR's next 30 days (D-149)", () => {
  it("puts the month's people and the changes waiting for the viewer on one line, in date order", () => {
    const pins = linePins(
      [moment("Anniversary", "Tarek Ayari", 3, { years: 4 }), moment("Back", "Khaled Sassi", 22), moment("Joins", "Late Joiner", 40)],
      [change(13), { ...change(5), id: "other", kind: "plan-decision" }],
      words,
      iso(0)
    );
    expect(pins.map((pin) => [pin.name, pin.what, Boolean(pin.waits)])).toEqual([
      ["Tarek Ayari", "4 years", false],
      ["Meriem Hamrouni", "Senior Software Engineer", true],
      ["Khaled Sassi", "Back from leave", false],
    ]);
  });
});
