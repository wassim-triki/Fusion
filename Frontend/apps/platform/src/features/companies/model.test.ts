import { describe, expect, it } from "vitest";
import type { CompanySummary } from "./api";
import {
  companyLaneFor,
  counted,
  groupCompanies,
  laneFor,
  markOf,
  needsCount,
  ribbonPoints,
  valueAt,
  weekHolding,
} from "./model";

const NOW = new Date(2026, 10, 25, 12);
const WEEKS = Array.from({ length: 12 }, (_, index) => {
  const monday = new Date(2026, 10, 23 - 7 * (11 - index));
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
});

function company(changes: Partial<CompanySummary>): CompanySummary {
  return {
    tenantId: changes.name ?? "x",
    name: "Company",
    slug: "company",
    brandColor: null,
    logoVersion: null,
    stage: "Running",
    standing: "Active",
    sandbox: false,
    marks: [],
    openedAt: "2026-09-01T09:00:00Z",
    activatedAt: "2026-09-01T10:00:00Z",
    firstImportAt: "2026-09-03T10:00:00Z",
    pausedAt: null,
    noAdministratorSince: null,
    people: 100,
    lastImport: null,
    modules: ["CoreHR"],
    moduleUse: [],
    administrators: [],
    invitation: null,
    weeks: WEEKS.map((weekStart, index) => ({
      weekStart,
      signedIn: index * 5,
    })),
    latest: null,
    comingUp: [],
    ...changes,
  };
}

describe("who needs Platform", () => {
  const nobody = company({
    name: "Nabeul",
    marks: [{ kind: "NoAdministrator", since: "2026-11-24T00:00:00Z" }],
  });
  const waiting = company({
    name: "Sfax",
    stage: "WaitingOnAdministrator",
    marks: [{ kind: "WaitingOnAdministrator", since: "2026-11-18T00:00:00Z" }],
  });
  const idle = company({
    name: "Djerba",
    marks: [{ kind: "NothingBroughtIn", since: "2026-11-15T00:00:00Z" }],
  });
  const running = company({ name: "Atlas" });
  const paused = company({
    name: "Kairouan",
    standing: "Paused",
    pausedAt: "2026-11-20T00:00:00Z",
  });
  const archived = company({ name: "Old", standing: "Archived", marks: [] });

  it("puts the worst first in Needs you, then running, paused and archived", () => {
    const groups = groupCompanies([
      running,
      idle,
      paused,
      waiting,
      archived,
      nobody,
    ]);
    expect(groups.map((group) => group.key)).toEqual([
      "needs",
      "running",
      "paused",
      "archived",
    ]);
    expect(groups[0]!.companies.map((entry) => entry.name)).toEqual([
      "Nabeul",
      "Sfax",
      "Djerba",
    ]);
    expect(needsCount([running, idle, paused, waiting, archived, nobody])).toBe(
      3
    );
  });

  it("folds sandboxes away from every count, even one that would need Platform", () => {
    const practice = company({
      name: "Practice",
      sandbox: true,
      marks: [{ kind: "NoAdministrator", since: "2026-11-24T00:00:00Z" }],
    });
    const groups = groupCompanies([running, practice, archived]);
    expect(groups.map((group) => group.key)).toEqual([
      "running",
      "sandbox",
      "archived",
    ]);
    expect(needsCount([running, practice])).toBe(0);
    expect(counted([running, practice, archived])).toEqual([running]);
  });

  it("marks a lost administrator as bad, a wait as a hold and a pause as paused", () => {
    expect(markOf(nobody)).toEqual({ kind: "NoAdministrator", tone: "bad" });
    expect(markOf(waiting)).toEqual({
      kind: "WaitingOnAdministrator",
      tone: "warn",
    });
    expect(markOf(paused)).toEqual({ kind: "Paused", tone: "paused" });
    expect(markOf(running)).toBeNull();
  });

  it("puts an undelivered invitation before the wait it belongs to", () => {
    const failed = company({
      marks: [
        { kind: "WaitingOnAdministrator", since: "2026-11-18T00:00:00Z" },
        { kind: "InvitationNotDelivered", since: "2026-11-18T00:00:00Z" },
      ],
    });
    expect(markOf(failed)).toEqual({
      kind: "InvitationNotDelivered",
      tone: "bad",
    });
  });
});

describe("a week on the timeline", () => {
  it("finds the shown week holding a moment", () => {
    expect(weekHolding(WEEKS, NOW.getTime())).toBe(11);
    expect(weekHolding(WEEKS, new Date(2026, 0, 1).getTime())).toBeNull();
  });

  it("says what a company was doing that week", () => {
    const fresh = company({
      openedAt: "2026-11-10T09:00:00Z",
      activatedAt: "2026-11-12T09:00:00Z",
      firstImportAt: "2026-11-19T09:00:00Z",
    });
    expect(valueAt(fresh, new Date(2026, 10, 5).getTime())).toEqual({
      state: "notOpened",
    });
    expect(valueAt(fresh, new Date(2026, 10, 11).getTime())).toEqual({
      state: "invited",
    });
    expect(valueAt(fresh, new Date(2026, 10, 15).getTime())).toEqual({
      state: "activated",
    });
    expect(valueAt(fresh, NOW.getTime())).toEqual({
      state: "signedIn",
      signedIn: 55,
      people: 100,
    });
    const paused = company({ pausedAt: "2026-11-20T00:00:00Z" });
    expect(valueAt(paused, NOW.getTime())).toEqual({ state: "paused" });
  });

  it("draws the ribbon only once people are in, inside the lane", () => {
    const lane = laneFor(WEEKS, 12, NOW);
    expect(
      ribbonPoints(company({ firstImportAt: null, people: 0 }), lane)
    ).toBeNull();
    const points = ribbonPoints(company({}), lane)!;
    expect(points.length).toBeGreaterThan(2);
    expect(points.every(([, height]) => height >= 0 && height <= 21)).toBe(
      true
    );
    expect(points[points.length - 1]![0]).toBeCloseTo(480, 0);
  });
});

describe("a company page's lane", () => {
  it("starts a few days before a recent opening and ends now", () => {
    const lane = companyLaneFor(
      company({ openedAt: "2026-11-18T09:00:00Z" }),
      NOW,
      760
    );
    expect(lane.width).toBe(760);
    expect(lane.x(lane.end)).toBe(760);
    expect(lane.x("2026-11-18T09:00:00Z")).toBeGreaterThan(0);
  });

  it("starts at the first counted week when the company is older than them", () => {
    const lane = companyLaneFor(company({}), NOW, 760);
    expect(lane.x(new Date(`${WEEKS[0]}T00:00:00`).getTime())).toBe(0);
    expect(lane.x("2026-09-01T09:00:00Z")).toBeLessThan(0);
  });
});
