// The presets (D-41), every date counted from the run day D (design D9): one copy per moment of the demo's chapter 3
// (plans/B-548-demo-run.md §6). The company's first performance year, no year before it (B-673), on the dates Fusion
// proposes (B-688, proposed-year.mjs). Each returns the foundation's as-of date, the year's dates (none on `fresh`) and a
// schedule that fills a timeline.
import { addDays, companySetup, conversations, draftRound, readNotifications, runCycle, setUpOnStage, teamOneOnOnes, ymd } from "./year.mjs";
import { nextWorkingDay, proposeYear, startFor } from "./proposed-year.mjs";

/** The first year from `start` as Fusion proposes it; the company arrived a month before. */
function firstYear(start) {
  const plan = proposeYear(start);
  const current = { key: "current", name: plan.name, start: plan.startDate, end: plan.endDate, deadline: plan.planningEndsOn, cadence: 30, plan };
  return { current, asOf: addDays(start, -30) };
}

function story(t, ctx, D, current) {
  companySetup(t, ctx, addDays(current.start, -5));
  setUpOnStage(t, ctx, addDays(current.start, -5));
  runCycle(t, ctx, current);
  conversations(t, ctx, current.start, D);
  teamOneOnOnes(t, ctx, current.start, D);
  readNotifications(t, ctx, addDays(D, -7));
}

export const PRESETS = {
  // Chapters 2 and 3.1: most people signed in, a few invitations still open; Nadia sets up and launches the year live.
  fresh: {
    label: "Fresh",
    summary: "Organization, workforce and accounts (a few invitations still open); competencies set up, no year yet.",
    openInvitations: 12,
    // Nadia adds the sixth rating level and "Client Communication" herself before she sets up the year (B-756).
    plan: (D) => ({
      asOf: addDays(D, -30),
      schedule: (t, ctx) => {
        companySetup(t, ctx, addDays(D, -10), { live: true });
        setUpOnStage(t, ctx, addDays(D, -10));
      },
    }),
  },
  planning: {
    label: "Planning",
    summary: "The first year started 12 days ago; team goals for 18 of 20 teams; plans in every state, the employee's a two-goal draft.",
    plan: (D) => {
      const { current, asOf } = firstYear(addDays(D, -12));
      current.employeeDraft = true; // she writes the rest live in 3.2
      return { asOf, year: current.plan, schedule: (t, ctx) => story(t, ctx, D, current) };
    },
  },
  midyear: {
    label: "Mid-year",
    summary: "The mid-year check-in came 2 days ago: plans approved, monthly check-ins, 1:1s, feedback and praise; a joiner in the year, a leaver out of it.",
    midyearMoves: true,
    plan: (D) => {
      const { current, asOf } = firstYear(startFor("midYearCheckInOn", addDays(D, -2), 182));
      current.askUpdateAt = addDays(D, -4);
      return { asOf, year: current.plan, schedule: (t, ctx) => story(t, ctx, D, current) };
    },
  },
  // `meanwhile-lateyear.mjs` then has most of the company write theirs (run sheet in data/README.md).
  lateyear: {
    label: "Late year",
    summary: "Reviews open the next working day (HR opens them live), the year's history behind it; the Year-end round drafted with the year's dates; one person who just changed manager.",
    teamChange: true,
    plan: (D) => {
      // The round opens by itself the next working day: build it the day before 3.4, so Nadia opens it on stage (D-163).
      // When no working-day start lands it there (it would need a weekend launch), the next working day that one does.
      let opens = nextWorkingDay(D), built = null;
      for (let tries = 0; tries < 5 && !built; tries++, opens = nextWorkingDay(opens)) {
        const year = firstYear(startFor("reviewOpensOn", opens, 319));
        if (ymd(year.current.plan.reviewOpensOn) === ymd(opens)) built = year;
      }
      if (!built) throw new Error(`No first year opens its reviews in the working week after ${ymd(D)}.`);
      const { current, asOf } = built;
      current.midyearStory = current.plan.midYearCheckInOn; // 3.3 as rehearsed, so 3.4 cites it
      return {
        asOf,
        year: current.plan,
        schedule: (t, ctx) => {
          story(t, ctx, D, current);
          draftRound(t, ctx, current, addDays(D, -2));
        },
      };
    },
  },
};
