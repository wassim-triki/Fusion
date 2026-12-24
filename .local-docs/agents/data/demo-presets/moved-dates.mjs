// B-855: where each date of a saved demo copy goes when it is put back on another day. The build day becomes the new
// day and the year's dates come from the build's own rule (presets.mjs); everything else keeps its distance in working
// days from the nearest of those, so order holds, what fell on a working day still does, and "today's 1:1" is today's.
import { COMPANY } from "./company-data.mjs";

const DAY_US = 86_400_000_000;
const HOUR_US = 3_600_000_000;
const number = (text) => Date.UTC(+text.slice(0, 4), +text.slice(5, 7) - 1, +text.slice(8, 10)) / 86_400_000;
const text = (day) => new Date(day * 86_400_000).toISOString().slice(0, 10);
const weekday = (day) => (((day + 3) % 7) + 7) % 7; // Monday 0
const works = (day) => weekday(day) < 5;
const founded = number(`${COMPANY.founded}-03-01`);

function workingDaysAfter(day, count) {
  while (count > 0) if (works(++day)) count--;
  return day;
}
function workingDaysBefore(day, count) {
  while (count > 0) if (works(--day)) count--;
  return day;
}
function firstMondayFrom(day) {
  while (weekday(day) !== 0) day++;
  return day;
}

export function microseconds(clock) {
  const [, h, m, s, fraction = ""] = /^(\d\d):(\d\d):(\d\d)(?:\.(\d+))?$/.exec(clock);
  return ((+h * 60 + +m) * 60 + +s) * 1_000_000 + Number(fraction.padEnd(6, "0").slice(0, 6));
}
function clockText(us) {
  const seconds = Math.floor(us / 1_000_000);
  const pad = (n) => String(n).padStart(2, "0");
  const fraction = String(us % 1_000_000).padStart(6, "0").replace(/0+$/, "");
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}${fraction ? `.${fraction}` : ""}`;
}

/** The days the build counts from, most important first. `at`: { day, asOf, plan? } as the preset plans them. */
function countedFrom(at, { effectiveDates }) {
  const D = number(at.day), asOf = number(at.asOf);
  return [
    ["day", D],
    ...Object.entries(at.plan ?? {}).map(([key, value]) => [key, number(value)]),
    ["asOf", asOf],
    ["setup", at.plan ? number(at.plan.startDate) - 5 : D - 10],
    // Core HR starts a job on its day and ends it on the day after its last one, weekend or not.
    ...(effectiveDates ? [["dayAfter", D + 1], ["joiner", D - 21]] : [["joiner", works(D - 21) ? D - 21 : workingDaysAfter(D - 21, 1)]]),
    ["plannedMove", firstMondayFrom(D + 21)],
  ];
}

/**
 * `from` and `to`: { day, asOf, plan? }. `savedClock` and `nowClock` ("HH:MM:SS[.ffffff]", UTC): what was recorded on
 * the build day up to the save never lands after `nowClock`; null when the copy is put back on a day already over.
 */
export function movedDates({ from, to, savedClock, nowClock = null, effectiveDates = false }) {
  const target = new Map(countedFrom(to, { effectiveDates }));
  const fixed = [];
  for (const [key, old] of countedFrom(from, { effectiveDates })) {
    const moved = target.get(key);
    if (fixed.every((f) => f.old !== old && f.moved !== moved && f.old < old === f.moved < moved)) fixed.push({ old, moved });
  }
  fixed.sort((a, b) => a.old - b.old);
  const [first] = fixed;
  const D = number(from.day), newD = number(to.day);
  const isFixed = new Map(fixed.map((f) => [f.old, f.moved]));
  const known = new Map();

  function place(day) {
    if (isFixed.has(day)) return isFixed.get(day);
    if (day <= founded) return day;
    // Hired long before: as many days before the company's first day in Fusion as they were.
    if (day < first.old) return day - first.old + first.moved;
    if (known.has(day)) return known.get(day);
    const i = fixed.findLastIndex((f) => f.old < day);
    const left = fixed[i], right = fixed[i + 1];
    const moved = works(day) ? placeWorkingDay(day, left, right) : placeWeekend(day);
    known.set(day, moved);
    return moved;
  }

  function placeWorkingDay(day, left, right) {
    const fromLeft = (x) => workingDaysAfter(left.moved, count(left.old + 1, x));
    if (!right) return fromLeft(day);
    if (left.moved + 1 > right.moved - 1) return day > D ? right.moved : left.moved;
    const middle = Math.floor((left.old + right.old) / 2);
    const moved = day <= middle ? fromLeft(day) : Math.max(workingDaysBefore(right.moved, count(day, right.old - 1)), fromLeft(middle));
    return offWeekend(Math.min(Math.max(moved, left.moved + 1), right.moved - 1), left.moved, right.moved);
  }

  /** With only a weekend left between two fixed days, a working day joins one of them, never today. */
  function offWeekend(day, from, to) {
    if (works(day)) return day;
    const before = workingDaysBefore(day, 1), after = workingDaysAfter(day, 1);
    if (before >= from && before !== newD) return before;
    return after <= to && after !== newD ? after : day;
  }

  /** A weekend day stays between its neighbours; with no weekend there any more, it joins the evening before it. */
  function placeWeekend(day) {
    let before = day - 1, after = day + 1;
    while (!works(before) && !isFixed.has(before)) before--;
    while (!works(after) && !isFixed.has(after)) after++;
    const low = place(before), high = place(after);
    const moved = Math.max(low, Math.min(low + (day - before), high - 1));
    return moved === newD ? high : moved;
  }

  function count(from, through) {
    let days = 0;
    for (let day = from; day <= through; day++) if (works(day)) days++;
    return days;
  }

  /** The old days that share this one's new day (nearly always itself alone), and the one that keeps its hours. */
  const shared = new Map();
  function sharing(day) {
    const moved = place(day);
    if (!shared.has(moved)) {
      let start = day, end = day;
      while (place(start - 1) === moved) start--;
      while (place(end + 1) === moved) end++;
      const days = Array.from({ length: end - start + 1 }, (_, i) => start + i);
      const main = days.find((d) => isFixed.has(d)) ?? days.find(works) ?? start;
      shared.set(moved, { start, end, main });
    }
    return shared.get(moved);
  }

  /** Days before the main one are pressed into its small hours, days after it into its evening. */
  function squeeze(day, us) {
    const { start, end, main } = sharing(day);
    if (start === end) return us;
    const morning = 6 * HOUR_US, evening = 18 * HOUR_US;
    const at = (day - main) * DAY_US + us;
    if (start < main && at < morning) {
      const length = (main - start) * DAY_US + morning;
      return Math.floor(((at - morning + length) * morning) / length);
    }
    if (end > main && at >= evening) return evening + Math.floor(((at - evening) * (6 * HOUR_US)) / ((end - main) * DAY_US + 6 * HOUR_US));
    return at;
  }

  const saved = microseconds(savedClock), now = nowClock === null ? null : microseconds(nowClock);
  const day = (value) => text(place(number(value)));
  return {
    day,
    /** Something that happened: `date` and `clock` in UTC. */
    recorded(date, clock) {
      const old = number(date);
      let us = microseconds(clock);
      if (us === 0) return [day(date), clock]; // a day kept as an instant
      if (old === D) {
        if (now === null || now >= saved || us > saved) return [day(date), clock];
        us = Math.floor((us * now) / saved);
      } else {
        const squeezed = squeeze(old, us);
        if (squeezed === us) return [day(date), clock];
        us = squeezed;
      }
      return [day(date), clockText(us)];
    },
    /** The Monday of a weekly count. */
    week(date) {
      const monday = (d) => d - weekday(d);
      return text(monday(newD) + number(date) - monday(D));
    },
  };
}
