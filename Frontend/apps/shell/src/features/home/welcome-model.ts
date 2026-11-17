/** First names, as the welcome and the first week say them. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** The first week's own tours in Core HR (B-516): each opens its spot on the person's profile. */
export const FIRST_WEEK_TOURS = {
  photo: "core.first-week.photo",
  about: "core.first-week.about",
} as const;
/** The welcome's mark in the person's guidance record, and the plan's once they've opened it. */
export const WELCOME_TOUR = "core.welcome";
export const PLAN_READ = "performance.first-week.plan";

export function firstWeekHref(item: keyof typeof FIRST_WEEK_TOURS): string {
  return `/core/profile?tour=${FIRST_WEEK_TOURS[item]}`;
}

/** Whole years, else whole months, since they started; null without a start date. */
export function tenure(
  startedOn: string | null,
  now: Date
): { years: number; months: number } | null {
  if (!startedOn) return null;
  const [y, m, d] = startedOn.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  let months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  if (now.getDate() < d) months -= 1;
  if (months < 0) return { years: 0, months: 0 };
  return { years: Math.floor(months / 12), months };
}

/** The first week: Core HR's first seven days, or the seven days after the welcome on Fusion. */
export function inFirstWeek(
  startedOn: string | null,
  welcomedAt: string | null,
  now: Date
): boolean {
  const DAY = 86_400_000;
  const within = (since: number) => since >= 0 && since < 7 * DAY;
  if (
    startedOn &&
    within(now.getTime() - new Date(`${startedOn}T00:00:00`).getTime())
  )
    return true;
  return Boolean(
    welcomedAt && within(now.getTime() - new Date(welcomedAt).getTime())
  );
}
