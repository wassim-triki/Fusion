import { describe, expect, it } from "vitest";
import type { GoalNodeDto } from "@repo/api";
import { resolveWorkspace, type UnitContext } from "./working-context-lib";

/** Minimal node factory — only the fields the derivation reads. */
function node(partial: Partial<GoalNodeDto> & Pick<GoalNodeDto, "id" | "ownershipScope">): GoalNodeDto {
  return {
    version: 0, id: partial.id,
    ownershipScope: partial.ownershipScope,
    title: partial.title ?? partial.id,
    state: partial.state ?? "Published",
    parentObjectiveId: partial.parentObjectiveId ?? null,
    orgUnitId: partial.orgUnitId ?? null,
    orgUnitName: partial.orgUnitName ?? null,
    accountablePersonId: partial.accountablePersonId ?? "person-1",
    accountablePersonName: partial.accountablePersonName ?? null,
    startDate: partial.startDate ?? "2026-08-01",
    endDate: partial.endDate ?? "2027-07-31",
    progressSource: partial.progressSource ?? "Direct",
    measurementSummary: partial.measurementSummary ?? "",
    hasProgress: partial.hasProgress ?? false,
    derivedProgress: partial.derivedProgress ?? 0,
    progressCoverage: partial.progressCoverage ?? null,
    isAlignmentBaseline: partial.isAlignmentBaseline ?? partial.state !== "Draft",
    isContributionBaselineLocked: partial.isContributionBaselineLocked ?? false,
    contributionWeightTotal: partial.contributionWeightTotal ?? 0,
    childCount: partial.childCount ?? 0,
    contributorCount: partial.contributorCount ?? 0,
    contributionToParent: partial.contributionToParent ?? null,
    publishedAt: partial.publishedAt ?? null,
    createdAt: partial.createdAt ?? "2026-01-01T00:00:00Z",
    updatedAt: partial.updatedAt ?? null,
  };
}

const TALENT_POD = "org-talent";
const PEOPLE_OPS = "org-peopleops";
const WORKPLACE_POD = "org-workplace";

const strategic = node({
  id: "strat-1",
  ownershipScope: "Company",
  title: "Improve employee development effectiveness",
  state: "Published",
  isAlignmentBaseline: true,
});

const peopleOpsObjective = node({
  id: "obj-peopleops",
  ownershipScope: "OrgUnit",
  title: "Build a high-performing people organization",
  orgUnitId: PEOPLE_OPS,
  orgUnitName: "People Operations",
  parentObjectiveId: "strat-1",
  state: "Published",
});

function talentUnit(overrides: Partial<UnitContext> = {}): UnitContext {
  return {
    orgUnitId: TALENT_POD,
    name: "Talent Pod",
    type: "Team",
    path: "Asteria Group / People Operations / Talent Pod",
    memberCount: 14,
    isOwnUnit: true,
    ...overrides,
  };
}

describe("resolveWorkspace — organization-wide context", () => {
  it("presents every strategic root with its immediate cascade", () => {
    const result = resolveWorkspace([strategic, peopleOpsObjective], { broad: true });

    expect(result.kind).toBe("organization");
    if (result.kind !== "organization") return;
    expect(result.blocks).toHaveLength(1);
    expect(result.blocks[0]!.node.id).toBe("strat-1");
    expect(result.blocks[0]!.ancestors).toHaveLength(0);
    expect(result.blocks[0]!.children.map((c) => c.id)).toEqual(["obj-peopleops"]);
  });

  it("includes Draft strategic roots (administration sees drafts)", () => {
    const draftStrategic = node({ id: "strat-draft", ownershipScope: "Company", state: "Draft", isAlignmentBaseline: false });
    const result = resolveWorkspace([strategic, draftStrategic], { broad: true });
    expect(result.kind).toBe("organization");
    if (result.kind !== "organization") return;
    expect(result.blocks.map((b) => b.node.id).sort()).toEqual(["strat-1", "strat-draft"]);
  });
});

describe("resolveWorkspace — own-unit context", () => {
  it("re-centers on a selected non-own unit without treating it as personal scope", () => {
    const selectedPeopleOps: UnitContext = {
      orgUnitId: PEOPLE_OPS,
      name: "People Operations",
      type: "Department",
      path: "Asteria Group / People Operations",
      memberCount: 22,
      isOwnUnit: false,
    };

    const result = resolveWorkspace([strategic, peopleOpsObjective], {
      broad: false,
      ownUnit: selectedPeopleOps,
    });

    expect(result.kind).toBe("unit");
    if (result.kind !== "unit") return;
    expect(result.unit.isOwnUnit).toBe(false);
    expect(result.blocks[0]!.node.id).toBe("obj-peopleops");
    expect(result.blocks[0]!.ancestors.map((node) => node.id)).toEqual(["strat-1"]);
  });

  it("shows the empty state with the company direction when the unit owns nothing (first level)", () => {
    const firstLevelUnit = talentUnit({ path: "Asteria Group / Talent Pod" });
    const result = resolveWorkspace([strategic], { broad: false, ownUnit: firstLevelUnit });

    expect(result.kind).toBe("unit-empty");
    if (result.kind !== "unit-empty") return;
    expect(result.hasPublishedDirection).toBe(true);
    expect(result.candidates).toHaveLength(1);
    // Direct parent is the company strategic root (no deeper unit above it).
    expect(result.candidates[0]!.node.id).toBe("strat-1");
    expect(result.candidates[0]!.ancestors).toHaveLength(0);
  });

  it("does not attribute a sibling unit's objective to the acting scope", () => {
    const workplaceObjective = node({
      id: "obj-workplace",
      ownershipScope: "OrgUnit",
      orgUnitId: WORKPLACE_POD,
      orgUnitName: "Workplace Pod",
      parentObjectiveId: "strat-1",
      state: "Published",
    });
    const result = resolveWorkspace([strategic, workplaceObjective], { broad: false, ownUnit: talentUnit() });
    expect(result.kind).toBe("unit-empty");
  });
});

describe("resolveWorkspace — drilled focus", () => {
  it("centers a focused objective on its real direct parent and children", () => {
    const talentPublished = node({
      id: "obj-talent",
      ownershipScope: "OrgUnit",
      orgUnitId: TALENT_POD,
      orgUnitName: "Talent Pod",
      parentObjectiveId: "obj-peopleops",
      state: "Published",
      childCount: 1,
    });
    const deeper = node({
      id: "obj-squad",
      ownershipScope: "OrgUnit",
      orgUnitName: "Hiring Squad",
      parentObjectiveId: "obj-talent",
      state: "Published",
    });
    const nodes = [strategic, peopleOpsObjective, talentPublished, deeper];

    const result = resolveWorkspace(nodes, { broad: true, focusId: "obj-talent" });
    expect(result.kind).toBe("focused");
    if (result.kind !== "focused") return;
    expect(result.unit.name).toBe("Talent Pod");
    expect(result.block.node.id).toBe("obj-talent");
    // Direct parent is People Operations; company is quiet ancestry above it.
    expect(result.block.ancestors.map((a) => a.id)).toEqual(["strat-1", "obj-peopleops"]);
    expect(result.block.children.map((c) => c.id)).toEqual(["obj-squad"]);
  });
});
