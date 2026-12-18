import type { ReportDefinition, ReportFieldDto, ReportMeasure, ReportRunDto } from "@repo/api";

/** The five questions, in the front page's order. */
export const questions: ReportMeasure[] = ["headcount", "joiners-leavers", "turnover", "tenure", "open-roles"];

/** Time here bands, as the server counts them: under 1, 1-2, 2-5, 5-8, 8 or more years. */
export const tenureBands = ["under1", "1to2", "2to5", "5to8", "8plus"] as const;

export function todayDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const columnsFor: Record<ReportMeasure, string[]> = {
  headcount: ["name", "job", "division", "place", "tenure", "rating"],
  "joiners-leavers": ["name", "event", "on", "job", "division", "tenure"],
  turnover: ["name", "on", "job", "division", "tenure"],
  tenure: ["name", "job", "division", "first-day", "tenure", "rating"],
  "open-roles": [],
};

export function defaultDefinition(measure: ReportMeasure, today: string, availableFields: ReportFieldDto[]): ReportDefinition {
  const has = (key: string) => availableFields.some((field) => field.key === key);
  const onDate = measure === "tenure" || measure === "open-roles";
  return {
    measure,
    groupBy: measure === "open-roles" && has("place") ? "place" : "division",
    mode: onDate ? "date" : "range",
    from: onDate ? today : `${Number(today.slice(0, 4)) - 7}-01-01`,
    to: today,
    interval: "year",
    filters: [],
    fields: columnsFor[measure].filter(has),
  };
}

/**
 * A question opened from Ask Fusion (B-147) carries its split and day: `groupBy` names the split and `on` the day,
 * so the report shows the same count the answer did. Anything the viewer's fields don't offer is ignored.
 */
export function askedDefinition(definition: ReportDefinition, params: URLSearchParams, availableFields: ReportFieldDto[]): ReportDefinition {
  const groupBy = params.get("groupBy");
  const on = params.get("on");
  let next = definition;
  if (groupBy && availableFields.some((field) => field.key === groupBy)) next = { ...next, groupBy };
  if (on && /^\d{4}-\d{2}-\d{2}$/.test(on)) next = { ...next, mode: "date", from: on, to: on };
  return next;
}

export function periodCount(interval: ReportDefinition["interval"], from: string, to: string) {
  const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
  const step = { month: 1, quarter: 3, year: 12 }[interval];
  return Math.floor(monthIndex(to) / step) - Math.floor(monthIndex(from) / step) + 1;
}

/** Who joined and left opens on the last whole year, as turnover does; the rest on their last period. */
export function openingFocus(definition: ReportDefinition): number | undefined {
  if (definition.measure !== "joiners-leavers" || definition.mode !== "range" || definition.interval !== "year") return undefined;
  const count = periodCount("year", definition.from, definition.to);
  return count > 1 && definition.to.slice(5) !== "12-31" ? count - 2 : undefined;
}

/** A series key of who joined and left ends in " · joiners" or " · leavers"; the rest is the group. */
export function flowGroup(key: string): { group: string; event: "joiners" | "leavers" | null } {
  const match = / · (joiners|leavers)$/.exec(key);
  return match ? { group: key.slice(0, match.index), event: match[1] as "joiners" | "leavers" } : { group: key, event: null };
}

/** Joined and left per period, and per group, from a run of who joined and left. */
export function flowsOf(run: ReportRunDto) {
  const joined = run.periods.map(() => 0), left = run.periods.map(() => 0);
  const groups = new Map<string, { joined: number[]; left: number[] }>();
  for (const series of run.series) {
    const { group, event } = flowGroup(series.key);
    if (!event) continue;
    const entry = groups.get(group) ?? { joined: run.periods.map(() => 0), left: run.periods.map(() => 0) };
    groups.set(group, entry);
    series.values.forEach((value, i) => {
      (event === "joiners" ? joined : left)[i]! += value ?? 0;
      (event === "joiners" ? entry.joined : entry.left)[i] = value ?? 0;
    });
  }
  return { joined, left, groups };
}

/** The groups of a run (flows keys folded), alphabetical: the order their hues are given in. */
export function groupsOf(run: ReportRunDto): string[] {
  return [...new Set(run.series.map((series) => flowGroup(series.key).group))].sort((a, b) => a.localeCompare(b));
}

/** The figure a run answers with at a period: totals, or for flows the leavers. */
export function figureAt(measure: ReportMeasure, run: ReportRunDto, index: number): number | null {
  if (measure === "joiners-leavers") return flowsOf(run).left[index] ?? null;
  if (measure === "open-roles") return run.roles?.length ?? run.totals[index] ?? null;
  return run.totals[index] ?? null;
}

/** The group with the most at a period, for "3 of them in Sfax". */
export function topGroup(run: ReportRunDto, index: number): { label: string; value: number } | null {
  let best: { label: string; value: number } | null = null;
  for (const series of run.series) {
    const value = series.values[index] ?? 0;
    if (series.label && value > 0 && (!best || value > best.value)) best = { label: series.label, value };
  }
  return best;
}
