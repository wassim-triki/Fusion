import { describe, expect, it } from "vitest";
import { anchorDelta, layoutTree } from ".";

describe("layoutTree", () => {
  const options = { nodeWidth: 100, nodeHeight: 40, nodesep: 10, ranksep: 60, margin: 0 };
  const fork = [
    { source: "a", target: "b" },
    { source: "a", target: "c" },
  ];

  it("puts roots on top and depth below", () => {
    const positions = layoutTree(["a", "b", "c"], fork, options);
    const a = positions.get("a")!;
    const b = positions.get("b")!;
    expect(b.y).toBe(positions.get("c")!.y);
    expect(b.y - a.y).toBe(40 + 60);
  });
});

describe("anchorDelta", () => {
  it("moves the viewport by the node's shift at the current zoom", () => {
    expect(anchorDelta({ x: 100, y: 50 }, { x: 40, y: 80 }, 0.5)).toEqual({ dx: 30, dy: -15 });
  });
});
