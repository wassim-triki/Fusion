// The year Fusion proposes on Set up the year for a company's first year (B-688): Performance's YearSetup.Propose
// (dates from the start, each on a working day after the one before) and the page's step off public holidays
// (year-setup.tsx offHolidays, `date-holidays` for the company's country). The copies run on it, so each moment of the
// demo shows the dates Nadia saw proposed live on `fresh`. Change it with those two, never alone.
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { addDays, utcDay, ymd } from "./year.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const Holidays = createRequire(path.join(repo, "Frontend", "apps", "performance", "package.json"))("date-holidays");

const COUNTRY = "TN"; // Core HR › Settings › Details on every copy
const WORKING = new Set([1, 2, 3, 4, 5]); // Core HR's work week on every copy
const isoWeekday = (d) => ((d.getUTCDay() + 6) % 7) + 1;
const holidays = new Map();
function isHoliday(d) {
  const year = d.getUTCFullYear();
  if (!holidays.has(year)) holidays.set(year, new Set(new Holidays(COUNTRY).getHolidays(year).filter((h) => h.type === "public").map((h) => h.date.slice(0, 10))));
  return holidays.get(year).has(ymd(d));
}

/** C#'s AddMonths: the same day, or the month's last when it has fewer. */
function addMonths(d, months) {
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d.getUTCDate(), last)));
}

const KEYS = ["planningEndsOn", "midYearCheckInOn", "reviewOpensOn", "selfReviewsDueOn", "managerReviewsDueOn", "calibrationOn", "resultsOutOn"];

/** Each date in KEYS order moved to the first day after the one before it that `ok` accepts. */
function stepOff(year, ok, limit = Infinity) {
  let after = year.startDate;
  for (const key of KEYS) {
    let day = year[key] > after ? year[key] : addDays(after, 1);
    for (let i = 0; i < limit && !ok(day); i++) day = addDays(day, 1);
    year[key] = after = day;
  }
  return year;
}

/** A first year starting `start` (no year before it), as the page shows it once the holidays load. */
export function proposeYear(start) {
  const startDate = utcDay(start);
  const endDate = addDays(addMonths(startDate, 12), -1);
  const review = addDays(endDate, -45);
  const year = {
    name: `FY${startDate.getUTCFullYear() + 1}`, startDate, endDate,
    planningEndsOn: addDays(startDate, 30), midYearCheckInOn: addMonths(startDate, 6), reviewOpensOn: review,
    selfReviewsDueOn: addDays(review, 14), managerReviewsDueOn: addDays(review, 21), calibrationOn: addDays(endDate, -21),
    resultsOutOn: addDays(endDate, -14),
  };
  stepOff(year, (d) => WORKING.has(isoWeekday(d)));
  return stepOff(year, (d) => WORKING.has(isoWeekday(d)) && !isHoliday(d), 14);
}

/** The first working day after `d` (Core HR's work week, Tunisia's public holidays). */
export function nextWorkingDay(d) {
  let day = addDays(utcDay(d), 1);
  while (!WORKING.has(isoWeekday(day)) || isHoliday(day)) day = addDays(day, 1);
  return day;
}

/** The start, near `D - offset`, whose proposed `key` falls on `target` (or closest before it), starting on a working day. */
export function startFor(key, target, offset) {
  let best = null;
  for (let shift = -10; shift <= 10; shift++) {
    const start = addDays(utcDay(target), -offset + shift);
    if (!WORKING.has(isoWeekday(start)) || isHoliday(start)) continue;
    const miss = (utcDay(target) - proposeYear(start)[key]) / 86_400_000;
    if (miss >= 0 && (!best || miss < best.miss)) best = { start, miss };
  }
  if (!best) throw new Error(`No start puts ${key} on or before ${ymd(target)}.`);
  return best.start;
}

export const planDates = (year) => Object.fromEntries(["startDate", "endDate", ...KEYS].map((k) => [k, ymd(year[k])]));
