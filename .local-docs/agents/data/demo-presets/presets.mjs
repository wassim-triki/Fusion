// The presets (D-41), every date counted from the run day D (design D9): one copy per moment of the demo's chapter 3
// (plans/B-548-demo-run.md §6). The company's first performance year, no year before it (B-673), on the dates Fusion
// proposes (B-688, proposed-year.mjs). Each returns the foundation's as-of date and a schedule that fills a timeline.
import { addDays, companySetup, conversations, draftRound, readNotifications, runCycle } from "./year.mjs";
import { proposeYear, startFor } from "./proposed-year.mjs";

/** The first year from `start` as Fusion proposes it; the company arrived a month before. */
function firstYear(start) {
  const plan = proposeYear(start);
  const current = { key: "current", name: plan.name, start: plan.startDate, end: plan.endDate, deadline: plan.planningEndsOn, cadence: 30, plan };
  return { current, asOf: addDays(start, -30) };
}

function story(t, ctx, D, current) {
  companySetup(t, ctx, addDays(current.start, -5));
  runCycle(t, ctx, current);
  conversations(t, ctx, current.start, D);
  readNotifications(t, ctx, addDays(D, -7));
}

export const PRESETS = {
  // Chapters 2 and 3.1: most people signed in, a few invitations still open; Nadia sets up and launches the year live.
  fresh: {
    label: "Fresh",
    summary: "Organization, workforce and accounts (a few invitations still open); competencies set up, no year yet.",
    openInvitations: 12,
    // Competencies with their ladders, the smallest family left for Nadia to draft live (B-696).
    plan: (D) => ({ asOf: addDays(D, -30), schedule: (t, ctx) => companySetup(t, ctx, addDays(D, -10)) }),
  },
  planning: {
    label: "Planning",
    summary: "The first year started 12 days ago; plans in every state, planning closes on the proposed day.",
    plan: (D) => {
      const { current, asOf } = firstYear(addDays(D, -12));
      return { asOf, schedule: (t, ctx) => story(t, ctx, D, current) };
    },
  },
  midyear: {
    label: "Mid-year",
    summary: "The mid-year check-in came 2 days ago: plans approved, monthly check-ins, 1:1s, feedback and praise; a joiner in the year, a leaver out of it.",
    midyearMoves: true,
    plan: (D) => {
      const { current, asOf } = firstYear(startFor("midYearCheckInOn", addDays(D, -2), 182));
      current.askUpdateAt = addDays(D, -4);
      return { asOf, schedule: (t, ctx) => story(t, ctx, D, current) };
    },
  },
  // `meanwhile-lateyear.mjs` then has most of the company write theirs (run sheet in data/README.md).
  lateyear: {
    label: "Late year",
    summary: "Reviews open by themselves in about 3 days, the year's history behind it; the Year-end round drafted with the year's dates.",
    plan: (D) => {
      const { current, asOf } = firstYear(startFor("reviewOpensOn", addDays(D, 3), 319));
      return {
        asOf,
        schedule: (t, ctx) => {
          story(t, ctx, D, current);
          draftRound(t, ctx, current, addDays(D, -2));
        },
      };
    },
  },
};
