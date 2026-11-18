import { daysUntil, type WorkListItem } from "./work-list";

/** Something dated that isn't work: a 1:1, a deadline, a cycle's end. */
export interface HomeMoment {
  id: string;
  module: string;
  kind: string;
  title: string;
  context?: string | null;
  /** ISO date (`yyyy-mm-dd`). */
  date: string;
  /** ISO UTC instant when the moment has a time. */
  at?: string | null;
  href: string;
  /** Work-item kinds this moment summarizes on its date. */
  covers?: string[] | null;
  /** The person the moment is about. */
  subject?: { displayName: string; employeeId?: string | null; photoUrl?: string | null } | null;
}

/** A work item as the home leads with it: with the kind (for agenda dedupe) and the steps of its path. */
export interface HomeWorkItem extends WorkListItem {
  kind?: string;
  /** ISO UTC instant since which someone else has waited on the person; null when nobody waits. */
  waitingSince?: string | null;
}


/** The local calendar day of a moment: its time's day when it has one, else its date. */
export function momentDay(moment: HomeMoment): string {
  return moment.at ? localDay(moment.at) : moment.date;
}

/**
 * Needs you in the order things are due (fusion-home): overdue work first (earliest due), then work someone else is
 * waiting on (longest wait), then the earliest due, then undated work as the modules gave it. A pending decision costs
 * another person time every day; one's own work that isn't due yet costs nothing today.
 */
export function orderWork<T extends HomeWorkItem>(work: readonly T[], today: Date): T[] {
  const rank = (item: T) => {
    if (item.dueOn && daysUntil(item.dueOn, today) < 0) return 0;
    if (item.waitingSince) return 1;
    return item.dueOn ? 2 : 3;
  };
  const within = (a: T, b: T) => {
    if (rank(a) === 1) return Date.parse(a.waitingSince!) - Date.parse(b.waitingSince!);
    return a.dueOn && b.dueOn ? (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0) : 0;
  };
  return [...work].sort((a, b) => rank(a) - rank(b) || within(a, b));
}

/** The local calendar day (`yyyy-mm-dd`) of a UTC instant. */
function localDay(instant: string): string {
  const at = new Date(instant);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
}

/** The moments within `days` of today, earliest first; work isn't repeated here, Needs you carries its due date. */
export function agendaEntries({ moments, today, days = 14 }: { moments: readonly HomeMoment[]; today?: Date; days?: number }): HomeMoment[] {
  const reference = today ?? new Date();
  const inWindow = (day: string) => {
    const offset = daysUntil(day, reference);
    return offset >= 0 && offset <= days;
  };
  const key = (moment: HomeMoment) => moment.at ?? `${moment.date}T23:59`;
  return moments.filter((moment) => inWindow(momentDay(moment))).sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}
