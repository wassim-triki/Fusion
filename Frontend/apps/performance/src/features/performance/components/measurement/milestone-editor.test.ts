import { expect, it } from "vitest";
import { emptyMilestone, spreadMilestones } from "./milestone-editor";

it("fills the shares and dates nobody set, and leaves the ones someone did", () => {
  const rows = [emptyMilestone(), emptyMilestone(), emptyMilestone()];
  const filled = spreadMilestones(rows, "2027-01-01", "2027-12-31");
  expect(filled.map((row) => row.weight)).toEqual(["33", "33", "34"]);
  expect(filled.map((row) => row.dueDate)).toEqual(["2027-05-31", "2027-08-31", "2027-12-31"]);

  const chosen = filled.map((row, i) => (i === 0 ? { ...row, weight: "50", autoWeight: false, dueDate: "2027-02-10", autoDue: false } : row));
  const again = spreadMilestones(chosen, "2027-01-01", "2027-12-31");
  expect(again.map((row) => row.weight)).toEqual(["50", "25", "25"]);
  expect(again[0]!.dueDate).toBe("2027-02-10");
});
