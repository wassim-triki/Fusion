import { describe, expect, it } from "vitest";
import { calibrationHref, newReviewRoundHref, objectiveHref, planHref, reviewHref, roundHref, withCycle, peerRequestHref, peerListHref } from "./performance-routes";

describe("canonical objective addresses", () => {
  it("addresses the supplied cycle independently of current workspace state", () => {
    expect(objectiveHref({ cycleId: "past-cycle", objectiveId: "objective" })).toBe("/cycles/past-cycle/objectives/objective");
  });
});

describe("other record addresses", () => {
  it("addresses a plan by its own cycle", () => {
    expect(planHref({ cycleId: "fy27", planId: "p1" })).toBe("/cycles/fy27/plans/p1");
  });

  it("addresses reviews, rounds and calibration by their own identity", () => {
    expect(reviewHref("r1")).toBe("/reviews/r1");
    expect(roundHref("round 1")).toBe("/reviews/rounds/round%201");
    expect(peerRequestHref("p 1")).toBe("/reviews/peer-requests/p%201");
    expect(peerListHref("r1")).toBe("/reviews?peers=r1");
    expect(newReviewRoundHref()).toBe("/reviews/rounds/new");
    expect(calibrationHref("round1")).toBe("/reviews/rounds/round1/calibration");
  });
});

describe("workspace cycle context", () => {
  it("adds the selected cycle while keeping existing parameters", () => {
    expect(withCycle("/team?filter=review", "fy26")).toBe("/team?filter=review&cycle=fy26");
    expect(withCycle("/plan", "fy26")).toBe("/plan?cycle=fy26");
  });
});
