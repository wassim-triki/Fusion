import { describe, expect, it } from "vitest";
import { asteriaHierarchy } from "../test/fixtures";
import {
  buildOrganizationHierarchy,
  deepestBlockingUnit,
  isInvalidMoveTarget,
  organizationAccessibleName,
  revealOrganizationUnit,
} from "./hierarchy";

describe("Organization hierarchy model", () => {
  it("indexes ancestry, descendants, depth, and duplicate-name context", () => {
    const model = buildOrganizationHierarchy(asteriaHierarchy);
    expect(model.depthById.get("data-ai")).toBe(3);
    expect(model.descendantsById.get("technology")).toEqual(new Set(["data-ai"]));
    expect(organizationAccessibleName(model, "operations-commercial")).toContain("under Asteria Group / Commercial");
    expect(isInvalidMoveTarget(model, "technology", "data-ai")).toBe(true);
    expect(isInvalidMoveTarget(model, "technology", "commercial")).toBe(false);
  });

  it("reveals collapsed ancestors without changing business data", () => {
    const model = buildOrganizationHierarchy(asteriaHierarchy);
    const collapsed = new Set(["asteria", "consulting", "technology"]);
    const revealed = revealOrganizationUnit(collapsed, model, "data-ai");
    expect(revealed.size).toBe(0);
  });

  it("finds a deterministic actionable leaf beneath a blocked unit", () => {
    const model = buildOrganizationHierarchy(asteriaHierarchy);
    // asteria → consulting → technology → data-ai (leaf) via first-child chain
    expect(deepestBlockingUnit(model, "asteria")).toBe("data-ai");
    expect(deepestBlockingUnit(model, "technology")).toBe("data-ai");
    // A leaf has no actionable descendant.
    expect(deepestBlockingUnit(model, "data-ai")).toBeNull();
  });
});
