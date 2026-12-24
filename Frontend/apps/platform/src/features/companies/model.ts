import type { TenantModule } from "@/features/tenants/api";
import type { CompanyMarkKind, CompanySummary } from "./api";

/** Platform's reading of the companies summary: who needs Fusion, how each lane is drawn, what a week held. Pure. */

const DAY = 86_400_000;

/** Fusion's modules in Home's order; Core HR comes with every company. */
export const MODULES: {
  module: TenantModule;
  name: string;
  fixed?: boolean;
}[] = [
  { module: "CoreHR", name: "Core HR", fixed: true },
  { module: "Performance", name: "Performance" },
  { module: "Assistant", name: "Ask Fusion" },
  { module: "Learning", name: "Learning" },
  { module: "Recruitment", name: "Recruitment" },
  { module: "Interview", name: "Interview" },
];

export function moduleName(module: TenantModule): string {
  return MODULES.find((entry) => entry.module === module)?.name ?? module;
}

/** The marks that need Platform to act, before the holds that only wait. */
const PROBLEMS: CompanyMarkKind[] = [
  "NoAdministrator",
  "InvitationNotDelivered",
  "InvitationExpired",
  "InvitationRevoked",
];

export type Tone = "bad" | "warn" | "paused" | null;

/** The one mark a company's row and sidebar entry show: the worst it has. */
export function markOf(
  company: CompanySummary
): { kind: CompanyMarkKind | "Paused"; tone: Tone } | null {
  if (company.standing === "Paused") return { kind: "Paused", tone: "paused" };
  if (company.standing === "Archived") return null;
  const problem = PROBLEMS.find((kind) =>
    company.marks.some((mark) => mark.kind === kind)
  );
  if (problem) return { kind: problem, tone: "bad" };
  const hold = company.marks[0];
  return hold ? { kind: hold.kind, tone: "warn" } : null;
}

export type GroupKey = "needs" | "running" | "paused" | "sandbox" | "archived";

/** Groups Home folds to one line until opened. */
export const FOLDED: GroupKey[] = ["sandbox", "archived"];

/** The companies Fusion counts: customers that aren't archived. */
export function counted(companies: CompanySummary[]): CompanySummary[] {
  return companies.filter(
    (company) => !company.sandbox && company.standing !== "Archived"
  );
}

export function groupOf(company: CompanySummary): GroupKey {
  if (company.sandbox) return "sandbox";
  if (company.standing === "Archived") return "archived";
  if (company.standing === "Paused") return "paused";
  return company.marks.length > 0 ? "needs" : "running";
}

const SEVERITY = (company: CompanySummary) => {
  const mark = markOf(company);
  return mark?.tone === "bad"
    ? 0
    : mark?.kind === "WaitingOnAdministrator"
      ? 1
      : 2;
};

/** Home's groups in order, each sorted: the worst first in Needs you, by name elsewhere. Empty groups left out. */
export function groupCompanies(
  companies: CompanySummary[]
): { key: GroupKey; companies: CompanySummary[] }[] {
  const order: GroupKey[] = ["needs", "running", "paused", "sandbox", "archived"];
  return order
    .map((key) => ({
      key,
      companies: companies
        .filter((company) => groupOf(company) === key)
        .sort(
          (a, b) =>
            (key === "needs" ? SEVERITY(a) - SEVERITY(b) : 0) ||
            a.name.localeCompare(b.name)
        ),
    }))
    .filter((group) => group.companies.length > 0);
}

export function needsCount(companies: CompanySummary[]): number {
  return companies.filter((company) => groupOf(company) === "needs").length;
}

/** When people first arrived: the first import, or activation for a company that added its people by hand. */
export function broughtInAt(company: CompanySummary): string | null {
  return (
    company.firstImportAt ??
    ((company.people ?? 0) > 0 ? company.activatedAt : null)
  );
}

/** Whole days since a moment, never negative. */
export function daysSince(value: string, now: Date): number {
  return Math.max(
    0,
    Math.floor((now.getTime() - new Date(value).getTime()) / DAY)
  );
}

// ── The timeline ──────────────────────────────────────

export const LANE_W = 480;
export const ROW_H = 64;
const RIBBON_H = 21;

export interface Lane {
  start: number;
  end: number;
  width: number;
  x: (at: string | number) => number;
}

function spanLane(start: number, end: number, width: number): Lane {
  return {
    start,
    end,
    width,
    x: (at) => {
      const time = typeof at === "number" ? at : new Date(at).getTime();
      return Math.round(((time - start) / (end - start)) * width * 10) / 10;
    },
  };
}

/** The lane's window: the first of the shown weeks to now. */
export function laneFor(weeks: string[], range: 12 | 4, now: Date): Lane {
  const first = weeks[Math.max(0, weeks.length - range)];
  const start = first ? localDay(first) : now.getTime() - range * 7 * DAY;
  return spanLane(start, now.getTime(), LANE_W);
}

/** A company page's lane: from a few days before it was opened (or the first week Fusion counts) to now. */
export function companyLaneFor(
  company: CompanySummary,
  now: Date,
  width: number
): Lane {
  const first = company.weeks[0];
  const opened = new Date(company.openedAt).getTime() - 4 * DAY;
  const start = Math.max(opened, first ? localDay(first.weekStart) : opened);
  return spanLane(Math.min(start, now.getTime() - 7 * DAY), now.getTime(), width);
}

function localDay(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!).getTime();
}

/** Ribbon points [x, half-height] for a company with people, from its arrival to now, a pause or losing its administrators. */
export function ribbonPoints(
  company: CompanySummary,
  lane: Lane,
  height = RIBBON_H
): [number, number][] | null {
  const arrived = broughtInAt(company);
  if (!arrived) return null;
  const from = new Date(arrived).getTime();
  const end = company.pausedAt
    ? new Date(company.pausedAt).getTime()
    : lane.end;
  const share = (signedIn: number) => {
    const people =
      company.people ??
      Math.max(...company.weeks.map((week) => week.signedIn), 1);
    return people > 0 ? Math.min(1, signedIn / people) * height : 0;
  };
  const points: [number, number][] = [[lane.x(from), 0]];
  for (const week of company.weeks) {
    const mid = localDay(week.weekStart) + 3.5 * DAY;
    if (mid < from) continue;
    points.push([lane.x(Math.min(end, mid)), share(week.signedIn)]);
  }
  const last = company.weeks[company.weeks.length - 1];
  if (company.noAdministratorSince)
    points.push([lane.x(company.noAdministratorSince), 0]);
  else
    points.push([
      lane.x(end),
      company.pausedAt || !last ? 0 : share(last.signedIn),
    ]);
  return points.filter(
    (point, index) => index === 0 || point[0] > points[index - 1]![0]
  );
}

/** A smooth path through the points (Catmull-Rom as cubic Béziers). */
export function smooth(points: [number, number][]): string {
  let d = `M${points[0]![0]},${points[0]![1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]!.toFixed(1)},${c1[1]!.toFixed(1)} ${c2[0]!.toFixed(1)},${c2[1]!.toFixed(1)} ${p2[0]},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** A ribbon mirrored around the lane's centre line, as one closed path; null with fewer than two points. */
export function ribbonPath(
  points: [number, number][],
  cy: number
): string | null {
  if (points.length < 2) return null;
  const top = points.map(([x, h]) => [x, cy - 1.5 - h] as [number, number]);
  const bottom = points
    .map(([x, h]) => [x, cy + 1.5 + h] as [number, number])
    .reverse();
  return `${smooth(top)} L${bottom[0]![0]},${bottom[0]![1].toFixed(1)} ${smooth(bottom).replace(/^M[^C]*/, "")} Z`;
}

/** Every company's sign-ins added up, week by week. */
export function totals(
  companies: CompanySummary[]
): { weekStart: string; signedIn: number }[] {
  const weeks = companies[0]?.weeks ?? [];
  return weeks.map((week, index) => ({
    weekStart: week.weekStart,
    signedIn: companies.reduce(
      (sum, company) => sum + (company.weeks[index]?.signedIn ?? 0),
      0
    ),
  }));
}

export function totalsRibbon(
  companies: CompanySummary[],
  lane: Lane
): [number, number][] {
  const sums = totals(companies);
  const max = Math.max(1, ...sums.map((week) => week.signedIn));
  const points: [number, number][] = [[lane.x(lane.start), 0]];
  for (const week of sums) {
    const mid = localDay(week.weekStart) + 3.5 * DAY;
    if (mid < lane.start) continue;
    points.push([lane.x(Math.min(lane.end, mid)), (week.signedIn / max) * 24]);
  }
  points.push([
    lane.x(lane.end),
    ((sums[sums.length - 1]?.signedIn ?? 0) / max) * 24,
  ]);
  return points.filter(
    (point, index) => index === 0 || point[0] > points[index - 1]![0]
  );
}

export type WeekValue =
  | { state: "notOpened" | "invited" | "activated" | "paused" }
  | { state: "signedIn"; signedIn: number; people: number | null };

/** What a company's row says for the week holding a moment. */
export function valueAt(company: CompanySummary, at: number): WeekValue {
  if (at < new Date(company.openedAt).getTime()) return { state: "notOpened" };
  if (!company.activatedAt || at < new Date(company.activatedAt).getTime())
    return { state: "invited" };
  const arrived = broughtInAt(company);
  if (!arrived || at < new Date(arrived).getTime())
    return { state: "activated" };
  if (company.pausedAt && at >= new Date(company.pausedAt).getTime())
    return { state: "paused" };
  const week = weekHolding(
    company.weeks.map((entry) => entry.weekStart),
    at
  );
  return {
    state: "signedIn",
    signedIn: week === null ? 0 : company.weeks[week]!.signedIn,
    people: company.people,
  };
}

/** The index of the shown week holding a moment, or null outside them. */
export function weekHolding(weeks: string[], at: number): number | null {
  for (let index = weeks.length - 1; index >= 0; index--) {
    const start = localDay(weeks[index]!);
    if (at >= start && at < start + 7 * DAY) return index;
  }
  return null;
}

/** The Monday a moment's week starts on, as a time. */
export function weekStartOf(weeks: string[], at: number): number | null {
  const index = weekHolding(weeks, at);
  return index === null ? null : localDay(weeks[index]!);
}

/** What a company without its own colour wears: Fusion's accent, the design system's `--primary` as a hex. */
const FUSION_ACCENT = "#FFE600";

/** Readable ink on a company's colour. */
export function inkOn(hex: string): string {
  const value = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#2E2E38" : "#FFFFFF";
}

/** The company's own colour, or Fusion's yellow when it hasn't chosen one. */
export function colourOf(company: Pick<CompanySummary, "brandColor">): string {
  return company.brandColor && /^#[0-9a-f]{6}$/i.test(company.brandColor)
    ? company.brandColor
    : FUSION_ACCENT;
}
