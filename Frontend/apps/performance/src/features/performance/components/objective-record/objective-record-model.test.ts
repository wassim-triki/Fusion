import { describe, expect, it } from "vitest";
import type { GoalDetailDto, GoalNodeDto } from "@repo/api";
import { resolveSections, toObjectiveRecord } from "./objective-record-model";
import { parseObjectiveMode, parseObjectiveRef } from "./objective-ref";

function node(overrides: Partial<GoalNodeDto> = {}): GoalNodeDto {
  return {
    version: 0, id: "obj-1",
    ownershipScope: "OrgUnit",
    title: "Grow talent",
    state: "Published",
    parentObjectiveId: "parent-1",
    orgUnitId: "unit-1",
    orgUnitName: "Talent Pod",
    accountablePersonId: "p-1",
    accountablePersonName: "Nour",
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    measurementSummary: "Manual percentage",
    isAlignmentBaseline: true,
    childCount: 0,
    hasProgress: false,
    derivedProgress: 0,
    publishedAt: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: null,
    ...overrides,
  };
}

function detail(overrides: Partial<GoalDetailDto> = {}, nodeOverrides: Partial<GoalNodeDto> = {}): GoalDetailDto {
  return {
    node: node(nodeOverrides),
    description: null,
    accountable: { id: "p-1", name: "Nour" },
    parent: node({ id: "parent-1", ownershipScope: "Company", title: "Grow the company", orgUnitName: null, parentObjectiveId: null }),
    children: [],
    alignedPlanObjectives: [],
    canGiveFeedback: false,
    canAskForFeedback: false,
    measurement: null,
    canEdit: false,
    canPublish: false,
    cycleId: "cycle-2026",
    plan: null,
    canDelete: false,
    canUpdateProgress: false,
    canReadProgressHistory: false,
    canArchive: false,
    archivedAt: null,
    status: null,
    canAcknowledgeStatus: false,
    ...overrides,
  };
}

describe("objective reference", () => {
  it("addresses an objective by its cycle and id, never by the current cycle", () => {
    const params = new URLSearchParams("cycle=c-2026&objective=o-1&mode=record");
    expect(parseObjectiveRef(params)).toEqual({ cycleId: "c-2026", objectiveId: "o-1" });
    expect(parseObjectiveMode(params)).toBe("record");
    expect(parseObjectiveRef(new URLSearchParams("objective=o-1"))).toBeNull();
  });
});

describe("toObjectiveRecord", () => {
  it("keeps the objective's own cycle on itself and its parent", () => {
    const record = toObjectiveRecord(detail());
    expect(record.ref).toEqual({ cycleId: "cycle-2026", objectiveId: "obj-1" });
    expect(record.parent).toEqual({
      ref: { cycleId: "cycle-2026", objectiveId: "parent-1" },
      title: "Grow the company",
      scopeLabel: "Company strategy", archived: false,
    });
    expect(record.kindLabel).toBe("Talent Pod goal");
  });

  it("reads a plan objective by its plan's state and weight", () => {
    const record = toObjectiveRecord(
      detail(
        { plan: { planId: "plan-1", planState: "Approved", planWeight: 60, owner: { id: "p-2", name: "Sami" }, canRequestUpdate: false } },
        { ownershipScope: "Employee", parentObjectiveId: null, orgUnitName: null }
      )
    );
    expect(record.kind).toBe("plan");
    expect(record.kindLabel).toBe("Standalone role goal");
    expect(record.accent).toBe("info");
    expect(record.planWeight).toBe(60);
    expect(record.isExecuting).toBe(true);
    expect(record.status.label).toBe("Approved");
  });
});

describe("resolveSections", () => {
  it("composes a published direction goal with the units carrying it", () => {
    const record = toObjectiveRecord(
      detail({ description: "Why it matters", children: [node({ id: "child-1" })] })
    );
    expect(resolveSections(record)).toEqual(["details", "hero", "units", "description"]);
  });

  it("tells a person's goal through its story of updates", () => {
    const record = toObjectiveRecord(
      detail(
        { plan: { planId: "plan-1", planState: "Submitted", planWeight: 40, owner: { id: "p-2", name: "Sami" }, canRequestUpdate: false } },
        { ownershipScope: "Employee" }
      )
    );
    expect(resolveSections(record)).toEqual(["details", "hero", "story"]);
  });
});

describe("archived direction", () => {
  it("keeps archived progress visible while omitting actions the server disallows", () => {
    const record = toObjectiveRecord(detail({}, { state: "Archived", hasProgress: true, derivedProgress: 65 }));
    expect(record.status.label).toBe("Archived");
    expect(record.isExecuting).toBe(true);
    expect(record.progress.derived).toBe(65);
    expect(record.can.archive).toBe(false);
  });
});
