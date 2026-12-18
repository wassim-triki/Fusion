import type { FrontPageDto } from "@repo/api";
import {
  addDays,
  frontEvents,
  peopleOn,
  type FrontEvent,
  type FrontPerson,
} from "../overview/model/front-page";

/** A change in the year: someone joined, left, or moved team, job, place or manager. */
export type MoveKind = "team" | "job" | "place" | "manager";
export interface YearMove {
  date: string;
  kind: MoveKind;
  person: FrontPerson;
  before: FrontPerson;
  /** The new manager's name, for a move to another manager's team. */
  manager: string | null;
}

/**
 * People across one year (B-773): who is here on its last day (or today), who was on 1 January, who joined, left
 * and moved in between, and the headcount after each change. Divisions are the departments' parents; a company
 * with no level above its departments groups by department.
 */
export interface PeopleYear {
  year: number;
  start: string;
  end: string;
  here: FrontPerson[];
  atStart: number;
  joined: { date: string; person: FrontPerson }[];
  left: { date: string; person: FrontPerson }[];
  moves: YearMove[];
  /** The headcount from 1 January, one step per join or leave. */
  steps: { date: string; count: number; change: 1 | -1; person: FrontPerson }[];
  groups: string[];
}

const MOVE_KINDS: Partial<Record<FrontEvent["kind"], MoveKind>> = {
  moves: "team",
  job: "job",
  placeChange: "place",
  managerChange: "manager",
};

/** The group a person counts under: their department's parent, the unit they lead when they sit above departments. */
export function groupOf(
  person: Pick<FrontPerson, "department" | "parent">,
  flat: boolean
): string | null {
  if (flat) return person.department ?? null;
  return person.department ? (person.parent ?? person.department) : null;
}

/** Group hues, in name order (identity hues; blue, the accent, last). */
const HUES = [4, 5, 3, 2, 6, 1];
export const groupHue = (groups: string[], group: string | null) => {
  const index = group ? groups.indexOf(group) : -1;
  return index < 0
    ? "var(--muted-foreground)"
    : `var(--identity-${HUES[index % HUES.length]})`;
};

export function peopleYear(data: FrontPageDto, year: number): PeopleYear {
  const start = `${year}-01-01`;
  const last = `${year}-12-31`;
  const end = last < data.today ? last : data.today;
  const here = peopleOn(data.people, end);
  const atStart = peopleOn(data.people, start).length;
  const events = frontEvents(data.people);
  // A leave is dated the person's last day: they count until the day after.
  const joined = events
    .filter((e) => e.kind === "joins" && e.date > start && e.date <= end)
    .map(({ date, person }) => ({ date, person }));
  const left = events
    .filter((e) => e.kind === "leaves" && e.date >= start && e.date < end)
    .map(({ date, person }) => ({ date, person }));
  const moves = events
    .filter(
      (e) => MOVE_KINDS[e.kind] && e.before && e.date > start && e.date <= end
    )
    .map((e) => ({
      date: e.date,
      kind: MOVE_KINDS[e.kind]!,
      person: e.person,
      before: e.before!,
      manager:
        data.people.find((p) => p.employeeKey === e.person.managerKey)?.name ??
        null,
    }))
    .reverse();
  const changes = [
    ...joined.map((j) => ({
      date: j.date,
      change: 1 as const,
      person: j.person,
    })),
    ...left.map((l) => ({
      date: addDays(l.date, 1),
      change: -1 as const,
      person: l.person,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  let count = atStart;
  const steps = changes.map((c) => ({ ...c, count: (count += c.change) }));
  const flat = isFlat(here);
  const groups = [
    ...new Set(
      here.map((p) => groupOf(p, flat)).filter((g): g is string => Boolean(g))
    ),
  ].sort((a, b) => a.localeCompare(b));
  return {
    year,
    start,
    end,
    here,
    atStart,
    joined,
    left,
    moves,
    steps,
    groups,
  };
}

export const isFlat = (people: FrontPerson[]) =>
  !people.some((p) => p.department && p.parent);

/** Whole years and a fraction since a first day, on a day. */
export const yearsSince = (firstDay: string, on: string) =>
  (Date.parse(on) - Date.parse(firstDay)) / (365.25 * 86400000);

/** Work anniversaries in the next two weeks: the day, and how many years. */
export function anniversaries(here: FrontPerson[], today: string, days = 14) {
  const until = addDays(today, days);
  const year = Number(today.slice(0, 4));
  return here
    .filter((p) => p.firstDay)
    .map((p) => {
      let next = `${year}${p.firstDay!.slice(4)}`;
      if (next < today) next = `${year + 1}${p.firstDay!.slice(4)}`;
      return {
        person: p,
        date: next,
        years: Number(next.slice(0, 4)) - Number(p.firstDay!.slice(0, 4)),
      };
    })
    .filter((a) => a.years >= 1 && a.date > today && a.date <= until)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** People whose first day is still ahead, soonest first. */
export function startsAhead(data: FrontPageDto) {
  return frontEvents(data.people)
    .filter((e) => e.kind === "joins" && e.date > data.today)
    .map(({ date, person }) => ({ date, person }));
}
