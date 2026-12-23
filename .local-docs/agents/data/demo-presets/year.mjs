// One performance year of the company (demo-company.json) as dated steps (design D9–D11 of add-demo-presets-seeder). Every step is a product
// API call made by the person who would act, at its own moment: the timeline runs steps in date order with the demo
// clock set to that moment, and stops at `until` (the build's real now), so nothing is written in the future.
// Choices that vary between people (who is late, who is at risk, who rates high) are deterministic by employee index.
import crypto from "node:crypto";
import fs from "node:fs";
import { as, clock } from "./client.mjs";
import { COMPANY as FIRM, P } from "./company-data.mjs";

export { P };

// ── Dates ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export const DAY = 86_400_000;
export const utcDay = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
export const addDays = (date, days) => new Date(date.getTime() + days * DAY);
export const ymd = (date) => date.toISOString().slice(0, 10);
const moment = (date, hour = 9, minute = 0) => new Date(utcDay(date).getTime() + (hour * 60 + minute) * 60_000).toISOString();
const daysBetween = (a, b) => Math.round((utcDay(b) - utcDay(a)) / DAY);

// ── Timeline ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** Steps in date order (a binary heap by moment, then insertion). Steps may schedule later steps. */
export class Timeline {
  constructor(until, log) { this.heap = []; this.seq = 0; this.until = until; this.log = log; this.ran = 0; this.batches = new Map(); }

  /** A step that may run side by side with the rest of its batch on the same day (no order among them). */
  addBatched(batch, when, label, run) {
    const key = `${batch} on ${when.slice(0, 10)}`;
    if (!this.batches.has(key)) this.batches.set(key, []);
    this.batches.get(key).push({ when, label, run });
  }

  add(when, label, run) {
    const item = { when, seq: this.seq++, label, run };
    const h = this.heap;
    h.push(item);
    for (let i = h.length - 1; i > 0;) {
      const parent = (i - 1) >> 1;
      if (this.#less(h[parent], h[i])) break;
      [h[parent], h[i]] = [h[i], h[parent]];
      i = parent;
    }
  }

  /** Independent steps (different people, their own moments) run side by side, `width` at a time, as one step. */
  addGroup(label, steps, width = 4) {
    if (!steps.length) return;
    const first = steps.reduce((a, b) => (a.when <= b.when ? a : b)).when;
    this.add(first, label, async () => {
      const queue = steps.filter((s) => s.when <= this.until);
      const worker = async () => {
        for (let step; (step = queue.shift());) {
          try { await clock.run(step.when, step.run); }
          catch (error) { throw new Error(`${step.when.slice(0, 16)} ${step.label}: ${error.message}`); }
          this.ran++;
        }
      };
      await Promise.all(Array.from({ length: width }, worker));
      this.ran--; // the group itself isn't a step
    });
  }

  #less(a, b) { return a.when < b.when || (a.when === b.when && a.seq < b.seq); }

  #pop() {
    const h = this.heap;
    const top = h[0];
    const last = h.pop();
    if (h.length) {
      h[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < h.length && this.#less(h[l], h[m])) m = l;
        if (r < h.length && this.#less(h[r], h[m])) m = r;
        if (m === i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return top;
  }

  async run() {
    for (const [key, steps] of this.batches) this.addGroup(key, steps);
    this.batches.clear();
    let month = "";
    while (this.heap.length && this.heap[0].when <= this.until) {
      const step = this.#pop();
      clock.set(step.when);
      if (step.when.slice(0, 7) !== month) { month = step.when.slice(0, 7); this.log(`… ${month} (${this.ran} steps so far)`); }
      try { await step.run(); }
      catch (error) { throw new Error(`${step.when.slice(0, 16)} ${step.label}: ${error.message}`); }
      this.ran++;
    }
    clock.set(null);
    return this.ran;
  }
}

// ── Story material ─────────────────────────────────────────────────────────────────────────────────────────────────
const hash = (...parts) => crypto.createHash("md5").update(parts.join(":")).digest().readUInt32BE(0);

// The three company goals Nadia sets on stage at 3.1.9 (B-738, B-741), word for word: three measures, three owners.
// Each later copy carries them, so the audience meets the same goals in every chapter.
export const COMPANY = [
  { title: "Win 20 new clients", owner: "Rym Bouslama",
    measurement: { method: "NumericTarget", baseline: 0, target: 20, unit: "new clients", direction: "Increase", milestones: [] } },
  { title: "Keep every site safe", owner: "Wiem Chebil",
    milestones: [["Check every site", 20, 2], ["Train every team", 30, 5], ["Fix what we found", 20, 8], ["Pass the safety audit", 30, 11]] },
  { title: "Go paperless on every project", owner: "Riadh Ghanmi", measurement: { method: "ManualPercentage", milestones: [] } },
];
/** A date some months into the year, never past its end (as the setup's idea dates its milestones). */
const monthsInto = (start, months, end) => {
  const d = new Date(start);
  d.setUTCMonth(d.getUTCMonth() + months);
  return ymd(d > end ? end : d);
};
// Each team's goal under a company goal (D-163), keyed by the team's unit and owned by its manager. Two teams have none:
// Project Controls, whose manager is seconded to a client and left out of the year, and Industrial Plants.
const num = (baseline, target, unit) => ({ method: "NumericTarget", baseline, target, unit, direction: target >= baseline ? "Increase" : "Decrease" });
const manual = { method: "ManualPercentage" };
const TEAM = {
  "TMS-BLD-SWE-T1": { title: "Double the requests from our website", parent: 0, measurement: num(50, 100, "requests a month") },
  "TMS-BLD-MEP-T1": { title: "Win the new hospital project", parent: 0, measurement: manual, slips: true },
  "TMS-BLD-MEP-T2": { title: "Send every offer within a week", parent: 0, measurement: num(55, 95, "% of offers") },
  "TMS-COR-PPL-T1": { title: "Train everyone on the paperless tools", parent: 2, measurement: num(0, 100, "% trained") },
  "TMS-BLD-SWE-T2": { title: "Put every site form in the app", parent: 2, measurement: num(20, 100, "% of forms") },
  "TMS-BLD-BIM-T1": { title: "Show every client their project in 3D", parent: 0, measurement: num(40, 100, "% of projects") },
  "TMS-BLD-BIM-T2": { title: "Get our designs approved the first time", parent: 0, measurement: num(50, 80, "% approved first time") },
  "TMS-INF-RDS-T1": { title: "Win the coastal road project", parent: 0, measurement: manual, slips: true },
  "TMS-INF-RDS-T2": { title: "Inspect 24 bridges this year", parent: 1, measurement: num(0, 24, "bridges inspected") },
  "TMS-INF-WAT-T1": { title: "Win back three past clients", parent: 0, measurement: num(0, 3, "clients") },
  "TMS-INF-WAT-T2": { title: "Send every report without printing it", parent: 2, measurement: num(30, 95, "% of reports") },
  "TMS-ENR-PWR-T1": { title: "Win three solar projects", parent: 0, measurement: num(0, 3, "projects") },
  "TMS-PRJ-SIT-T1": { title: "Check every site every month", parent: 1, measurement: num(50, 100, "% of sites") },
  "TMS-PRJ-SIT-T2": { title: "Fix every safety problem within a week", parent: 1, measurement: num(20, 7, "days to fix") },
  "TMS-COR-FIN-T1": { title: "Send every invoice by email", parent: 2, measurement: num(40, 100, "% of invoices") },
  "TMS-COR-BID-T1": { title: "Win one offer in three", parent: 0, measurement: num(20, 33, "% of offers won") },
  "TMS-COR-IT-T1": { title: "Move every paper file online", parent: 2, measurement: manual },
  "TMS-COR-IT-T2": { title: "Give every new colleague a safety day", parent: 1, measurement: num(0, 100, "% of new colleagues") },
};
const FIRST = [
  ["Finish my projects on time", 60, 95, "% on time"], ["Answer clients within a day", 50, 95, "% of messages"],
  ["Raise client satisfaction", 70, 90, "out of 100"], ["Meet 12 possible clients", 0, 12, "clients"],
  ["Visit every site I work on", 0, 20, "visits"], ["Fix mistakes the week they're found", 40, 95, "% of mistakes"],
];
const SECOND = ["Help a new colleague settle in", "Write down how we do things", "Share what I learn with the team",
  "Get my reports out the same week", "Give clients prices they can rely on", "Do one project with another team"];
const THIRD = ["Finish the hospital design", "Organise the team's client day", "Write the guide for new colleagues",
  "Prepare the new price list", "Lead a project from start to finish"];
// The software teams write software (user 2026-12-22: "fitting goals ... just not overcomplicated, nor overly broad"). A goal
// each under their team's, handed out in order so nobody on Karim's team shares one.
const SOFTWARE_FIRST = {
  "TMS-BLD-SWE-T1": [
    ["Make every page load in under 2 seconds", 6, 2, "seconds"], ["Reply to every website request the same day", 40, 95, "% of requests"],
    ["Show 20 finished projects on the website", 4, 20, "projects"], ["Make the website work well on phones", 30, 100, "% of pages"],
    ["Offer the website in French and Arabic", 0, 100, "% of pages"], ["Test every page before it goes live", 40, 100, "% of pages"],
    ["Keep the website online all year", 8, 1, "outages"], ["Get us on the first page of Google", 1, 10, "searches"],
    ["Publish a client story every month", 0, 12, "stories"], ["Make the contact form shorter", 12, 5, "questions"],
    ["Get 500 people on our newsletter", 80, 500, "subscribers"], ["Let clients book a call online", 0, 60, "% of calls"],
    ["Cut spam from the contact form", 40, 5, "% of messages"], ["Refresh every photo on the website", 0, 100, "% of photos"],
  ],
  "TMS-BLD-SWE-T2": [
    ["Fix every reported bug within a week", 40, 90, "% of bugs"], ["Make the site app work without a connection", 0, 100, "% of screens"],
    ["Cut the site app's crashes", 30, 5, "crashes a month"], ["Test each release on five phones", 1, 5, "phones"],
    ["Get the site app onto every site", 12, 30, "sites"], ["Upload a site photo in under 5 seconds", 20, 5, "seconds"],
  ],
};
const SOFTWARE_SECOND = ["Review each other's code within a day", "Automate the tests we still run by hand", "Write a short guide for every new feature",
  "Sit with a client once a quarter", "Tidy up the oldest part of the code"];
const SOFTWARE_THIRD = ["Launch the new project dashboard", "Replace the old file-sharing tool", "Build a calendar for the whole team", "Move our email to the new system"];
const SOFTWARE_MILESTONES = [["Design agreed", 30, 75], ["First version in use", 30, 180], ["Open to everyone", 40, 300]];
const MILESTONES = [["Plan agreed", 30, 75], ["First version", 30, 180], ["Finished", 40, 300]];
const NOTES = {
  OnTrack: ["The client is happy with what they've seen so far.", "Ahead of plan after a quiet month.", "The team uses it now, and it saves us time.",
    "Caught up after the holiday weeks.", "The first part is finished.", "Good meeting with the client this week."],
  AtRisk: ["Waiting for the client's answer before the next step.", "Two people on leave this month; catching up in the next one.",
    "The client asked for changes; it takes a few more weeks.", "An urgent project came first this month.",
    "Still missing information from the supplier.", "It takes longer than we thought; I'm asking for help."],
  OffTrack: ["The client paused the project; nothing moves until they restart.", "I moved to another project in spring; this needs a new date.",
    "The work doubled after the client's changes; the date no longer holds."],
};
const SOFTWARE_NOTES = {
  OnTrack: ["The first version is out and people use it.", "Two clients tried it this month; both kept it.", "Ahead of plan after a quiet month.", "Released on time, with no complaints since."],
  AtRisk: ["Testing found more to fix than we expected.", "Waiting for a client to try it before the next step.", "Two people on leave this month; catching up in the next one.", "An urgent fix for a client took most of the month."],
  OffTrack: ["The first version didn't work for clients; starting again from their comments.", "Moved to an urgent client fix since spring; this needs a new date."],
};
// The employee writes software: her check-ins say so.
const EMPLOYEE_NOTES = {
  // Each on-track note is about its own goal: the app is measured in seconds, support by percentage.
  app: ["The app opens faster again this month.", "The home screen opens almost at once now."],
  OnTrack: ["Every support email this month got an answer the same day.", "Fewer people wrote to support this month; the answers page helps."],
  AtRisk: ["The design is taking longer than I planned; catching up next month.", "Waiting for everyone to agree on the home page.", "The changes people asked for took most of the month."],
};
const PRAISE = [
  "Thank you for jumping in when two of us were away. The client never noticed a thing.",
  "You explained it so simply that the whole room got it.",
  "You found the mistake before the client did. Quick, quiet and thorough.",
  "Thanks for staying late on Thursday. We made it because of you.",
  "Our new colleague told me you made their first week easy. That matters.",
  "The client wrote to say how much they enjoyed working with you.",
  "You asked the question nobody else dared to ask, and it saved us a month.",
  "Great presentation. People are still talking about it.",
  "You always answer, even when it isn't your problem. Thank you.",
  "Everything was ready a day early. That gave us all some room to breathe.",
  "Thank you for teaching me the new tool. I use it every day now.",
  "You kept everyone calm in a difficult week.",
];
const FEEDBACK = [
  "Your update was short and clear. Keep writing them this way.",
  "You told us about the delay early, so we had time to react. Keep doing that.",
  "The meeting ran long. A shorter list of topics would leave time to decide.",
  "You had the best idea in the room and waited until the end to say it. Speak up sooner.",
  "Working on this with you was easy. You listen first, then you suggest.",
  "The client loved the demo. Next time, leave more time for their questions.",
  "You take on a lot. Ask for help before the last day, not on it.",
  "Your notes helped me pick this up without a single call.",
  "Good work on the first version. Show it to us earlier next time, even unfinished.",
  "You stayed patient with a difficult client, and it paid off.",
  "I wasn't sure who was doing what. One line at the end of the meeting would fix that.",
  "You think about the people who will use it, and it shows.",
];

// How a person's year goes (D-163): most have every goal on track; about one in four has one goal in trouble (at risk, off
// track, or never updated). The employee's goal under the team's is at risk; one of the manager's people is off track on everything but
// is rated top (the rating that disagrees with its results).
function trouble(ctx, index) {
  // Yasmine's website goal, under Karim's: her check-in and his off-track row are about the same goal (B-755). It is
  // found by its title (`storyIndex`), since the server lists a plan's goals in its own order.
  if (index === P.EMPLOYEE) return { objective: 1, kind: "AtRisk" };
  if (index === ctx.disagreeing) return { objective: null, kind: "OffTrack" };
  const h = hash("trouble", index) % 100;
  if (h < 74) return null;
  return { objective: hash("troubleGoal", index) % 3, kind: h < 90 ? "AtRisk" : h < 97 ? "OffTrack" : "Silent" };
}

/** The goal Yasmine adds on stage in 3.2 (B-818): the later copies find it, and its first step, by these words. */
const WEBSITE_GOAL = "Launch the new website";
const WEBSITE_STEP = "Agree on the design";
const WEBSITE_HOW = "The new website in three steps: Agree on the design, Build it, Go live";
const websiteGoal = (plan) => {
  const goal = plan.objectives.find((o) => o.title === WEBSITE_GOAL);
  if (!goal) throw new Error(`The employee's plan has no goal "${WEBSITE_GOAL}".`);
  return goal;
};
/** Where a goal stands in the story: the employee's website goal is always 1, wherever the server lists it. */
const storyIndex = (person, objective, index) =>
  person.index !== P.EMPLOYEE ? index : objective.title === WEBSITE_GOAL ? 1 : index === 1 ? 0 : index;

function profile(ctx, index, objective) {
  const t = trouble(ctx, index);
  return t && (t.objective === null || t.objective === objective) ? t.kind : "OnTrack";
}

const TOP = 6; // the six levels, Outstanding above Exceptional (B-695)

function rating(ctx, person) {
  if (person.index === ctx.disagreeing) return TOP;
  if (person.index === P.EMPLOYEE) return 4;
  // A believable spread (about 2% 6, 9% 5, 29% 4, 45% 3, 13% 2, 2% 1), held at 3 for anyone with an objective off track.
  const h = hash("rating", person.index) % 100;
  let r = h < 2 ? 6 : h < 11 ? 5 : h < 40 ? 4 : h < 85 ? 3 : h < 98 ? 2 : 1;
  if ([0, 1, 2].some((o) => profile(ctx, person.index, o) === "OffTrack")) r = Math.min(r, 3);
  // A rating agrees with the goals unless the story says otherwise: the low levels only for someone whose goals are in
  // trouble, so calibration's "rating and goals disagree" finds the story's cases, not a dozen of the hash's (2026-12-16).
  if (r <= 2 && !trouble(ctx, person.index)) r = 3;
  if (r >= 5 && trouble(ctx, person.index)) r = 4;
  if (person.managerIndex === P.GENEROUS) r = Math.min(TOP, r + 1); // the generous manager
  return r;
}

const POTENTIAL = ["Growing", "High", "Developing", "Growing", "Growing"];
// What reviewers and people write, varied per person so a calibration page doesn't read one sentence fourteen times.
const MANAGER_WORDS = [
  "Keep taking projects from start to finish.", "Take the lead on next year's client proposals.", "Mentor the two new joiners in the team.",
  "Make the weekly update a team habit.", "Spend more time with clients early in a project.", "Pick one goal to stretch on, not three.",
  "Share what you learn in the monthly technical review.", "Plan the handovers before the deadline, not after.",
];
const SELF_WORDS = [
  "Taking a project from the first meeting to the last.", "The client workshop that turned a complaint into a renewal.", "Cutting the time we spend on checks in half.",
  "Covering for the team during the summer without missing a date.", "The onboarding guide new joiners now use.", "Getting the safety audit closed a month early.",
];
// The company's own question, added on stage in 3.1 for both sides: the manager's (B-703) and the person's (D-184, B-734).
const SAFETY_QUESTION = "How did they keep their sites safe?";
const SAFETY_SELF_QUESTION = "How did you keep your sites safe?";
const SAFETY_WORDS = [
  "Ran the monthly site walk without missing one and closed every finding within the week.", "Stopped work on the scaffold until it was fixed, and told the client why.",
  "Briefed every new joiner on site before their first visit.", "Kept the permit-to-work log clean on both sites all year.",
  "Raised the near miss at the pump station and led the fix.", "Mostly office-based this year; on the two site visits, followed every rule.",
];
const SAFETY_SELF_WORDS = [
  "Ran the monthly site walk every month and closed what we found within the week.", "Stopped the scaffold work until it was fixed, and told the client why.",
  "Briefed each new joiner on site before their first visit.", "Kept the permit-to-work log clean on both of my sites.",
  "Raised the near miss at the pump station and helped fix it.", "Mostly in the office this year; on my two site visits I followed every rule.",
];
// What people write under each goal in their self-review (D-184).
const GOAL_WORDS = [
  "Delivered the main milestones; the last one waits on another team.", "Got there in the last quarter, once the client signed off the scope.",
  "Ahead of target since the summer; the checks we added made the difference.", "Halfway there: the first half went well, the second stalled on resourcing.",
  "Everything went out on time, two of them early.", "Missed it: the client paused the project in September.",
];
const MANAGER_SUMMARY_HIGH = ["A strong year: delivered what mattered and lifted the team around them.", "The team's anchor this year; clients ask for them by name.", "Raised the bar on quality and brought others with them."];
const MANAGER_SUMMARY_MID = ["Met most of the role; the hardest objective is still open.", "Solid and dependable; next year is about owning more.", "Good delivery, uneven communication; both are fixable."];
const pickWords = (pool, key, index) => pool[hash(key, index) % pool.length];

// ── Context ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** People, lookups and the deterministic story choices shared by every year of a preset. */
export function storyContext(people) {
  const byIndex = (i) => people[i - 1];
  const reportsOf = (i) => people.filter((p) => p.managerIndex === i);
  const managersOthers = reportsOf(P.MANAGER).filter((p) => !Object.values(P).includes(p.index));
  return {
    people,
    byIndex,
    reportsOf,
    // The top of the company has nobody to review them; the seconded manager is left out at launch, as Nadia does in 3.1.
    participants: people.filter((p) => p.index !== 1 && p.index !== P.SECONDED),
    reviewerOf: (p) => byIndex(p.managerIndex),
    disagreeing: managersOthers[0]?.index ?? null,
    admin: () => as(byIndex(P.ADMIN).email),
    values: [],
    praiseValues: [],
    cycles: {},
  };
}

/**
 * Competencies the reviews rate (and growth goals and feedback name): an engineering consultancy's own, by name (B-696).
 * Three to start: on stage Nadia adds Coordination, the one a multi-discipline firm misses, and drafts its row (3.1).
 */
const COMPETENCIES = ["Technical Rigour", "Safety First", "Client Communication"];
/** The one Nadia adds herself in the settings scene before 3.1 (B-756), so `fresh` starts without it. */
const ADDED_ON_STAGE = "Client Communication";

/**
 * HR's competencies with what each level asks (B-696), the same words in every copy (B-826). Only a family or level the
 * saved words don't cover is drafted by the AI, as HR does on the page. With `trim`, an existing copy's others are taken
 * away as the page does (deleted, or archived once rated). A draft the AI refuses leaves its family short, never stops
 * the build. Returns those families.
 */
const LEVELS = JSON.parse(fs.readFileSync(new URL("./competency-levels.json", import.meta.url), "utf8"));
export async function setUpCompetencies(admin, { trim = false, names = COMPETENCIES } = {}) {
  const path = "/api/performance/settings/competencies";
  const active = (await admin.get(path)).filter((c) => c.state === "Active");
  for (const name of names) if (!active.some((c) => c.name === name)) await admin.post(path, { name });
  if (trim)
    for (const c of active.filter((c) => !names.includes(c.name)))
      await (c.firstUsedAt ? admin.post(`${path}/${c.id}/archive`, { expectedVersion: c.version }) : admin.call("DELETE", `${path}/${c.id}`, { expectedVersion: c.version }));
  const { families, competencies } = await admin.get(`${path}/by-job`);
  const rated = competencies.filter((c) => names.includes(c.name));
  const left = [];
  for (const family of families) {
    const saved = family.levels.flatMap((l) => rated.map((c) => ({ competencyId: c.id, levelId: l.id, text: LEVELS[family.label]?.[c.name]?.[l.label], source: "Drafted" })));
    if (saved.length && saved.every((c) => c.text)) {
      await admin.put(`${path}/expectations`, { familyId: family.id, cells: saved });
      continue;
    }
    try {
      const { cells } = await admin.post(`${path}/expectations/draft`, { familyId: family.id });
      if (cells.length)
        await admin.put(`${path}/expectations`, {
          familyId: family.id,
          cells: cells.map((c) => ({ competencyId: c.competencyId, levelId: c.levelId, text: c.text, source: "Drafted" })),
        });
    } catch (error) {
      console.warn(`  ${family.label}: no ladder drafted (${error.message.slice(0, 160)})`);
      left.push(family.label);
    }
  }
  return left;
}

/** The six-level scale Nadia saves on stage before 3.1 (B-695): Outstanding added above Exceptional. */
export async function sixLevels(admin) {
  const path = "/api/performance/settings/rating-scale";
  const scale = await admin.get(path);
  if (scale.levels.some((l) => l.label === "Outstanding")) return;
  await admin.put(path, {
    expectedVersion: scale.version,
    levels: [...scale.levels, { value: scale.levels.length + 1, label: "Outstanding", description: "Set the standard the whole company works to" }],
  });
}

/** Competencies with their ladders, the six-level scale, and the company's values praise is tagged with; once per preset.
 * With `live`, what Nadia adds on stage is left out: the sixth level and one competency. */
export function companySetup(t, ctx, when, { live = false } = {}) {
  t.add(moment(when, 9), "HR sets up the competencies and the rating scale", async () => {
    await setUpCompetencies(ctx.admin(), live ? { names: COMPETENCIES.filter((name) => name !== ADDED_ON_STAGE) } : {});
    if (!live) await sixLevels(ctx.admin());
    ctx.values = (await ctx.admin().get("/api/performance/settings/competencies")).filter((c) => c.state === "Active").map((c) => c.id);
    ctx.praiseValues = (await ctx.admin().get("/api/performance/values")).map((v) => v.id);
  });
}

/** The company's own safety question, in every copy (no longer added on stage, B-756): asked of the manager (B-703) and the person (B-734). */
export function setUpOnStage(t, ctx, when) {
  t.add(moment(when, 10), "HR adds the safety question for both sides", async () => {
    const path = "/api/performance/settings/review-questions";
    const active = (await ctx.admin().get(path)).filter((q) => q.state === "Active");
    for (const [text, audience] of [[SAFETY_QUESTION, "Manager"], [SAFETY_SELF_QUESTION, "Person"]])
      if (!active.some((q) => q.text === text)) await ctx.admin().post(path, { text, audience });
  });
}

/**
 * Everyone who can sign in has finished Home's welcome and its first-visit tour (D-163): the company arrived weeks before every copy's moment.
 * People whose invitation is still open (on `fresh`) are skipped.
 */
export async function welcomeDone(people, width = 6) {
  const queue = [...people];
  let done = 0;
  const worker = async () => {
    for (let person; (person = queue.shift());) {
      let guidance;
      try { guidance = await as(person.email).get("/api/identity/guidance"); }
      catch { continue; } // no account yet
      if (["core.welcome", "home.around"].every((id) => guidance.tours?.[id]?.state === "finished")) { done++; continue; }
      await as(person.email).put("/api/identity/guidance", {
        guideHidden: guidance.guideHidden, toursOff: guidance.toursOff, active: null,
        tours: { ...Object.fromEntries(Object.entries(guidance.tours ?? {}).map(([id, mark]) => [id, mark.state])), "core.welcome": "finished", "home.around": "finished" },
      });
      done++;
    }
  };
  await Promise.all(Array.from({ length: width }, worker));
  return done;
}

// ── A cycle ────────────────────────────────────────────────────────────────────────────────────────────────────────
const cycleVersion = async (session, cycle) => (await session.get(`/api/performance/cycles/${cycle.id}`)).cycle.version;

/** Draft with its steps planned and company objectives: ready to launch (everyone in Core HR with a manager is in). */
function prepareCycle(t, ctx, cycle, when, hour = 9) {
  t.add(moment(when, hour), `HR prepares ${cycle.name}`, async () => {
    const hr = ctx.admin();
    const created = await hr.post("/api/performance/cycles", {
      name: cycle.name, startDate: ymd(cycle.start), endDate: ymd(cycle.end), planningDeadline: ymd(cycle.deadline),
      description: `Annual performance and growth cycle for ${FIRM.name}.`,
      // Fusion's proposed year (B-688, proposed-year.mjs); the round follows the plan (B-678).
      plan: {
        reviewOpensOn: ymd(cycle.plan.reviewOpensOn), resultsOutOn: ymd(cycle.plan.resultsOutOn), midYearCheckInOn: ymd(cycle.plan.midYearCheckInOn),
        selfReviewsDueOn: ymd(cycle.plan.selfReviewsDueOn), managerReviewsDueOn: ymd(cycle.plan.managerReviewsDueOn), calibrationOn: ymd(cycle.plan.calibrationOn),
        joinersJoin: true, droppedCompanyGoalIds: [],
        whoIsIn: { leaveOut: [], exceptions: [{ employeeId: ctx.byIndex(P.SECONDED).employeeId, in: false, reason: "Seconded to a client this year" }] },
      },
    });
    cycle.id = created.id ?? created.cycle?.id;
    cycle.base = `/api/performance/cycles/${cycle.id}`;
    cycle.strategy = [];
    for (const goal of COMPANY) {
      const owner = ctx.people.find((p) => p.name === goal.owner);
      if (!owner) throw new Error(`No ${goal.owner} on the roster for "${goal.title}"`);
      const measurement = goal.milestones
        ? { method: "WeightedMilestones", milestones: goal.milestones.map(([title, weight, months]) => ({ title, weight, dueDate: monthsInto(cycle.start, months, cycle.end) })) }
        : goal.measurement;
      const objective = await hr.post(`${cycle.base}/strategy`, {
        title: goal.title, description: null, accountablePersonId: owner.employeeId,
        startDate: ymd(cycle.start), endDate: ymd(cycle.end), publish: true, expectedVersion: await cycleVersion(hr, cycle),
        measurement,
      });
      cycle.strategy.push(objective.id);
    }
  });
}

/**
 * One cycle from preparation to wherever `until` stops it.
 * cycle: { key, name, start, end, deadline, cadence: 30|90, plan (proposed-year.mjs), askUpdateAt? }. Set up and launched on its first day, as Nadia does on `fresh`.
 */
export function runCycle(t, ctx, cycle) {
  ctx.cycles[cycle.key] = cycle;
  cycle.plans = {};
  prepareCycle(t, ctx, cycle, cycle.start, 7);
  // Launching ends the year before it (D-57), carrying its unfinished goals into their owners' drafts.
  t.add(moment(cycle.start, 8), `HR launches ${cycle.name}`, async () => {
    const hr = ctx.admin();
    await hr.post(`${cycle.base}/launch`, { expectedVersion: await cycleVersion(hr, cycle) });
  });
  teamObjectives(t, ctx, cycle, addDays(cycle.start, 1));
  for (const person of ctx.participants) planning(t, ctx, cycle, person);
  checkIns(t, ctx, cycle);
  development(t, ctx, cycle);
  if (cycle.askUpdateAt) askForUpdate(t, ctx, cycle, cycle.askUpdateAt);
  if (cycle.midyearStory) midyearStory(t, ctx, cycle, cycle.midyearStory);
}

/**
 * What chapter 3.3 does on stage, for the copies after it (B-548): Karim asks for an update, Yasmine ticks her late first
 * step and keeps the goal at risk with her note, asks Ines for feedback on that goal, Ines answers, Karim agrees a task at
 * their 1:1 and praises Ines for her answer. The words are the rehearsal's, so 3.4's review and its draft cite them.
 */
function midyearStory(t, ctx, cycle, when) {
  const employee = ctx.byIndex(P.EMPLOYEE), manager = ctx.byIndex(P.MANAGER), ines = ctx.byIndex(P.PEER_A);
  const goal = {};
  askForUpdate(t, ctx, cycle, addDays(when, -2));
  t.add(moment(when, 10), "Yasmine ticks her first step and keeps the goal at risk", async () => {
    const me = as(employee.email);
    const { plan } = await me.get(`${cycle.base}/plan`);
    goal.id = websiteGoal(plan).id;
    const route = `${cycle.base}/objectives/${goal.id}/progress`;
    await record(me, route, (progress) => ({
      expectedVersion: progress.version, percentage: null, numericActual: null, status: "AtRisk", isCorrection: false, evidence: [],
      contextNote: "The design took longer than planned, but it's done. I'm building it now.",
      milestones: (progress.milestones ?? []).filter((m) => m.title === WEBSITE_STEP).map((m) => ({ milestoneId: m.id, completed: true })),
    }));
  });
  const ask = { id: crypto.randomUUID() };
  t.add(moment(when, 10, 20), "Yasmine asks Ines for feedback on that goal", async () => {
    await as(employee.email).post("/api/performance/feedback/requests", {
      id: ask.id, question: "What would you change in the new website before it goes live?", inviteeEmployeeIds: [ines.employeeId],
      dueDate: ymd(addDays(when, 14)), competencyId: null, cycleId: cycle.id ?? null, objectiveId: goal.id,
    });
  });
  t.add(moment(addDays(when, 1), 14), "Ines answers Yasmine", async () => {
    await as(ines.email).post(`/api/performance/feedback/requests/${ask.id}/answer`, {
      feedbackId: crypto.randomUUID(),
      message: "Love the new look. Make the contact button easier to find.",
    });
  });
  t.add(moment(addDays(when, 2), 11), "Karim agrees a task with Yasmine at their 1:1", async () => {
    const series = ctx.series?.[`${P.MANAGER}:${P.EMPLOYEE}`];
    if (!series) throw new Error("The manager's 1:1s with the employee are not started.");
    await as(manager.email).post(`/api/performance/one-on-ones/${series}/actions`,
      { id: crypto.randomUUID(), text: "Choose the project photos for the home page", ownerEmployeeId: employee.employeeId, dueDate: ymd(addDays(when, 26)) });
  });
  t.add(moment(addDays(when, 2), 15), "Karim praises Ines", async () => {
    const values = await ctx.admin().get("/api/performance/values");
    const oneTeam = values.find((v) => v.name === "One team") ?? values[0];
    await as(manager.email).post("/api/performance/praise", {
      id: crypto.randomUUID(), recipientEmployeeIds: [ines.employeeId], valueId: oneTeam.id,
      message: "You answered Yasmine the same day, and your tip makes the new website better for every client.",
    });
  });
}

/** The manager who leads a team's unit: the one in it whose reports sit in it too. */
const teamOwner = (ctx, unit) =>
  ctx.people.find((p) => p.organization === unit && ctx.people.some((q) => q.managerIndex === p.index && q.organization === unit));

/** Each team's goal, published the day after launch, before anyone writes a plan (written with its manager, HR publishes it). */
function teamObjectives(t, ctx, cycle, when) {
  cycle.team = {};
  for (const [k, [unit, spec]] of Object.entries(TEAM).entries()) {
    t.add(moment(when, 10, k * 3), `${unit}'s team goal is published`, async () => {
      const hr = ctx.admin();
      const owner = teamOwner(ctx, unit);
      const me = (await as(owner.email).get("/api/corehr/workforce/me")).employee;
      const created = await hr.post(`${cycle.base}/goals`, {
        orgUnitId: me.orgUnit.orgUnitId, orgUnitName: me.orgUnit.name, title: spec.title, description: null,
        accountablePersonId: owner.employeeId, parentObjectiveId: cycle.strategy[spec.parent], startDate: null, endDate: null,
        progressSource: "Direct", measurement: spec.measurement, expectedVersion: await cycleVersion(hr, cycle),
      });
      await hr.post(`${cycle.base}/goals/${created.node.id}/publish`, { expectedVersion: created.node.version });
      cycle.team[unit] = created.node.id;
    });
  }
}

function objectivesFor(ctx, cycle, person, draftOnly = false) {
  // Yasmine's plan is the one she writes on stage in 3.2 (B-755), word for word: the draft holds the first two, she adds
  // the third under Karim's goal live, and every later copy carries all three.
  if (person.index === P.EMPLOYEE)
    return [
      { title: "Make our app twice as fast", description: null, parentObjectiveId: null, startDate: null, endDate: null, planWeight: 40,
        measurement: { method: "NumericTarget", baseline: 6, target: 3, unit: "seconds to open", direction: "Decrease", milestones: [] } },
      { title: "Answer support emails the same day", description: null, parentObjectiveId: null, startDate: null, endDate: null, planWeight: 35,
        measurement: { method: "ManualPercentage" } },
      { title: WEBSITE_GOAL, description: null, startDate: null, endDate: null, planWeight: 25,
        parentObjectiveId: cycle.team[person.organization] ?? cycle.strategy[0],
        measurement: { method: "WeightedMilestones", milestones: [[WEBSITE_STEP, 30, 90], ["Build it", 30, 200], ["Go live", 40, 280]]
          .map(([title, weight, at]) => ({ title, weight, dueDate: ymd(addDays(cycle.start, at)) })) } },
    ];
  const software = SOFTWARE_FIRST[person.organization];
  const place = software ? ctx.people.filter((p) => p.organization === person.organization && p.index !== P.EMPLOYEE).findIndex((p) => p.index === person.index) : 0;
  const first = software ? software[place % software.length] : FIRST[hash("first", person.index) % FIRST.length];
  const second = software ? SOFTWARE_SECOND[place % SOFTWARE_SECOND.length] : SECOND[hash("second", person.index) % SECOND.length];
  const third = software ? SOFTWARE_THIRD[place % SOFTWARE_THIRD.length] : THIRD[hash("third", person.index) % THIRD.length];
  const parent = cycle.team[person.organization] ?? cycle.strategy[person.index % 3];
  return [
    { title: first[0], description: null, parentObjectiveId: parent, startDate: null, endDate: null, planWeight: 40,
      measurement: { method: "NumericTarget", baseline: first[1], target: first[2], unit: first[3], direction: first[2] >= first[1] ? "Increase" : "Decrease", milestones: [] } },
    { title: second, description: null, startDate: null, endDate: null,
      // About two in five also tie their second objective to company direction.
      parentObjectiveId: hash("aligned2", person.index) % 5 < 2 ? cycle.strategy[(person.index + 1) % 3] : null,
      planWeight: 35, measurement: { method: "ManualPercentage" } },
    { title: third, description: null, parentObjectiveId: null, startDate: null, endDate: null,
      planWeight: 25, measurement: { method: "WeightedMilestones", milestones: (software ? SOFTWARE_MILESTONES : MILESTONES).map(([title, weight, at]) => ({ title, weight, dueDate: ymd(addDays(cycle.start, at)) })) } },
  ];
}

/** Each person writes, submits and gets their plan approved; some are returned once, a few approved late. */
function planning(t, ctx, cycle, person) {
  const i = person.index;
  const s = cycle.start;
  // Personas follow the planning preset's story; everyone else spreads over the window.
  const fixed = {
    [P.EMPLOYEE]: { write: 3, submit: 10, decide: 14 },
    [P.PEER_A]: { write: 4, submit: 20, decide: 22 },
    [P.PEER_C]: { write: 2, submit: 5, decide: 6 },
    [P.PEER_B]: { write: 3, submit: 7, decide: 9, returned: true, address: 16 },
  }[i];
  const late = hash("late", i) % 10;
  const plan = fixed ?? {
    write: late === 0 ? 20 : 2 + (i % 8),
    submit: late === 0 ? 24 : late === 1 ? 26 : 2 + (i % 8) + 1 + (i % 12),
    returned: hash("returned", i) % 7 === 3,
  };
  plan.decide ??= hash("approvedLate", i) % 13 === 5 ? daysBetween(s, cycle.deadline) + 3 : plan.submit + 1 + (i % 3);
  plan.address ??= plan.decide + 1;
  const hour = 9 + (i % 8);
  const base = () => cycle.base;
  const me = as(person.email);
  const reviewer = () => as(ctx.reviewerOf(person).email);

  // On `planning` the employee has started a draft with two goals and writes the rest live in 3.2 (D-163).
  const draftOnly = i === P.EMPLOYEE && cycle.employeeDraft;
  t.addBatched(`${cycle.name} plans`, moment(addDays(s, plan.write), hour), `${person.name} writes a plan`, async () => {
    let written = await me.post(`${base()}/plan`, { expectedVersion: await cycleVersion(me, cycle) });
    // Goals carried from last year wait in the draft; this cast writes its own year, so they drop them.
    for (const carried of written.objectives ?? [])
      written = await me.call("DELETE", `${base()}/plan/objectives/${carried.id}`, { expectedVersion: written.version });
    for (const objective of objectivesFor(ctx, cycle, person, draftOnly).slice(0, draftOnly ? 2 : 3))
      written = await me.post(`${base()}/plan/objectives`, { ...objective, expectedVersion: written.version });
    // A retried call whose first try had landed leaves a goal twice (weights then pass 100%): drop the copy.
    let { plan: current } = await me.get(`${base()}/plan`);
    const seen = new Set();
    for (const objective of current.objectives) {
      if (!seen.has(objective.title)) { seen.add(objective.title); continue; }
      current = await me.call("DELETE", `${base()}/plan/objectives/${objective.id}`, { expectedVersion: current.version });
    }
    cycle.plans[i] = written.id;
  });
  if (draftOnly) return;
  t.addBatched(`${cycle.name} plans`, moment(addDays(s, plan.submit), hour, 30), `${person.name} submits`, async () => {
    const { plan: current } = await me.get(`${base()}/plan`);
    await me.post(`${base()}/plan/submit`, { expectedVersion: current.version });
  });
  if (plan.returned) {
    t.addBatched(`${cycle.name} plans`, moment(addDays(s, plan.decide), 15), `${ctx.reviewerOf(person).name} returns ${person.name}'s plan`, async () => {
      const current = await reviewer().get(`${base()}/plans/${cycle.plans[i]}`);
      await reviewer().post(`${base()}/plans/${current.id}/return`, {
        feedback: "Close, but make the second objective measurable.", expectedVersion: current.version,
        changeRequests: [{ objectiveId: current.objectives[1].id, text: "Say what done looks like, and by when." }],
      });
    });
    t.addBatched(`${cycle.name} plans`, moment(addDays(s, plan.address), 11), `${person.name} addresses the change request and resubmits`, async () => {
      let { plan: current } = await me.get(`${base()}/plan`);
      for (const request of current.history.at(-1)?.changeRequests ?? [])
        current = await me.post(`${base()}/plan/change-requests/${request.id}/address`, { reply: "Added a measure and a date.", expectedVersion: current.version });
      await me.post(`${base()}/plan/submit`, { expectedVersion: current.version });
    });
    plan.decide = plan.address + 1;
  }
  t.addBatched(`${cycle.name} plans`, moment(addDays(s, plan.decide), 16), `${ctx.reviewerOf(person).name} approves ${person.name}'s plan`, async () => {
    const current = await reviewer().get(`${base()}/plans/${cycle.plans[i]}`);
    await reviewer().post(`${base()}/plans/${current.id}/approve`, { expectedVersion: current.version });
  });
}

function progressInput(ctx, cycle, person, index, objective, progress, when) {
  const kind = profile(ctx, person.index, index);
  const elapsed = Math.min(1, daysBetween(cycle.start, when) / daysBetween(cycle.start, cycle.end));
  const early = daysBetween(cycle.start, when) < 75;
  const status = kind === "OnTrack" ? "OnTrack" : kind === "AtRisk" ? (early ? "OnTrack" : "AtRisk") : (early ? "AtRisk" : "OffTrack");
  // Each goal keeps its own pace, so a team's numbers differ (D-163): on track 90–125% of the time gone, at risk 55–79%, off track 30–49%.
  const spread = hash("pace", person.index, index) % 100;
  const pace = status === "OnTrack" ? 0.9 + spread * 0.0035 : status === "AtRisk" ? 0.55 + spread * 0.0025 : 0.3 + spread * 0.002;
  const pct = Math.min(100, Math.round(100 * elapsed * pace));
  // A note for every goal in trouble, and now and then for one on track; each goal moves through its own notes.
  const pool = (person.index === P.EMPLOYEE && EMPLOYEE_NOTES[status === "OnTrack" && objective.measurement?.method === "NumericTarget" ? "app" : status]) || (SOFTWARE_FIRST[person.organization] ? SOFTWARE_NOTES : NOTES)[status];
  const note = status === "OnTrack" && hash("onTrackNote", person.index, index, when) % 4 ? null
    : pool[(hash("note", person.index, index) + daysBetween(cycle.start, when)) % pool.length];
  const body = { expectedVersion: progress.version, percentage: null, numericActual: null, milestones: null, status, contextNote: note, isCorrection: false, evidence: [] };
  const m = objective.measurement ?? {};
  if (m.method === "NumericTarget") {
    // Nobody meets 3.4 clients: only seconds carry a decimal.
    const value = m.baseline + ((m.target - m.baseline) * pct) / 100;
    body.numericActual = m.unit?.startsWith("seconds") ? Math.round(value * 10) / 10 : Math.round(value);
  }
  else if (m.method === "WeightedMilestones") {
    const due = (progress.milestones ?? []).filter((x) => !x.isCompleted && x.dueDate && x.dueDate <= ymd(when));
    const done = status === "OffTrack" ? due.slice(0, (progress.milestones ?? []).every((x) => !x.isCompleted) ? 1 : 0) : due;
    // Yasmine's late first step stays open: she ticks it on stage in 3.3 and the goal moves (B-755).
    // Once 3.3 has happened (a later copy), her mid-year check-in ticked it and the steps after it follow as usual.
    if (person.index === P.EMPLOYEE && index === 1 && !(cycle.midyearStory && ymd(when) > ymd(cycle.midyearStory))) done.length = 0;
    // Nothing newly due: a status-only check-in.
    if (done.length) body.milestones = done.map((x) => ({ milestoneId: x.id, completed: true }));
    // Yasmine's website tells its own story after the design: being built, then live before the reviews.
    if (person.index === P.EMPLOYEE && index === 1) {
      const completed = (progress.milestones ?? []).filter((x) => x.isCompleted || done.includes(x)).length;
      if (completed === (progress.milestones ?? []).length) {
        body.status = "OnTrack";
        body.contextNote = "The new website is live, and requests are already coming in.";
      } else if (completed && status === "AtRisk") body.contextNote = "Building takes longer than I planned; two pages left.";
    }
  } else body.percentage = pct;
  return body;
}

/**
 * A company goal owner's check-in `share` of the way through the year: new clients come in a little behind the
 * clock, paperless runs ahead of it, safety ticks each milestone once its due date has passed.
 */
export function companyCheckIn(goal, progress, share, when) {
  const base = { expectedVersion: progress.version, isCorrection: false, evidence: [], contextNote: null, percentage: null, numericActual: null, milestones: null };
  if (goal.measurement?.method === "NumericTarget") {
    const { baseline, target } = goal.measurement;
    const late = share > 0.5;
    return { ...base, status: late ? "AtRisk" : "OnTrack", contextNote: late ? "Two clients moved their decision to next month." : null, numericActual: Math.round(baseline + (target - baseline) * Math.min(1, share * 0.8)) };
  }
  if (goal.measurement?.method === "ManualPercentage") return { ...base, status: "OnTrack", percentage: Math.min(100, Math.round(share * 108)) };
  const due = (progress.milestones ?? []).filter((m) => !m.isCompleted && m.dueDate && m.dueDate <= ymd(when));
  return { ...base, status: "OnTrack", milestones: due.map((m) => ({ milestoneId: m.id, completed: true })) };
}

/**
 * Records one check-in. A 409 after a dropped connection usually means the first try landed: if the newest entry is at
 * this step's moment it did; otherwise someone else wrote in between and it is written again on the fresh version.
 */
async function record(me, route, body) {
  const progress = await me.get(route);
  try { await me.post(route, body(progress)); }
  catch (error) {
    if (error.status !== 409) throw error;
    const fresh = await me.get(route);
    if (fresh.history?.[0]?.recordedAt?.slice(0, 16) === clock.get().slice(0, 16)) return;
    await me.post(route, body(fresh));
  }
}

/** Check-ins every `cadence` days from 45 days in until two weeks before the end, by every person with an approved plan. */
function checkIns(t, ctx, cycle) {
  const last = addDays(cycle.end, -14);
  for (let offset = 45, k = 0; addDays(cycle.start, offset) <= last; offset += cycle.cadence, k++) {
    const when = addDays(cycle.start, offset);
    const round = [];
    const add = (at, label, run) => round.push({ when: at, label, run });
    for (const person of ctx.participants) {
      // About one in eleven people (never a persona) lets a round pass without a check-in.
      if (!Object.values(P).includes(person.index) && hash("skip", person.index, k) % 100 < 9) continue;
      const me = as(person.email);
      add(moment(addDays(when, person.index % 4), 9 + (person.index % 8), 15), `${person.name} checks in`, async () => {
        const { plan } = await me.get(`${cycle.base}/plan`);
        if (plan?.state !== "Approved") return;
        for (const [place, objective] of plan.objectives.entries()) {
          const index = storyIndex(person, objective, place);
          if (profile(ctx, person.index, index) === "Silent") continue;
          const route = `${cycle.base}/objectives/${objective.id}/progress`;
          await record(me, route, (progress) => progressInput(ctx, cycle, person, index, objective, progress, when));
        }
      });
    }
    // Team goal owners report on their team's goal at the same rhythm; two teams slip after four months.
    for (const [unit, spec] of Object.entries(TEAM)) {
      const owner = teamOwner(ctx, unit);
      add(moment(when, 17), `${owner.name} checks in on the team goal`, async () => {
        if (!cycle.team[unit]) return;
        const route = `${cycle.base}/objectives/${cycle.team[unit]}/progress`;
        const status = spec.slips && offset > 120 ? "AtRisk" : "OnTrack";
        const pace = status === "AtRisk" ? 0.75 : 0.92 + (hash("teamPace", unit) % 20) / 100;
        const pct = Math.min(100, Math.round((100 * offset * pace) / daysBetween(cycle.start, cycle.end)));
        const m = spec.measurement;
        await record(as(owner.email), route, (progress) => ({
          expectedVersion: progress.version, milestones: null, isCorrection: false, evidence: [], status,
          contextNote: status === "AtRisk" ? (unit === "TMS-BLD-MEP-T1" ? "The client moved two meetings; their answer comes next month."
            : "The ministry asked for a second offer; we send it next month.") : null,
          percentage: m.method === "ManualPercentage" ? pct : null,
          numericActual: m.method === "NumericTarget" ? Math.round(m.baseline + ((m.target - m.baseline) * pct) / 100) : null,
        }));
      });
    }
    // Company goal owners report at the same rhythm (B-773), so Insights draws each company goal's line through the year.
    for (const [i, goal] of COMPANY.entries()) {
      const owner = ctx.people.find((p) => p.name === goal.owner);
      add(moment(when, 17, 30), `${goal.owner} checks in on "${goal.title}"`, async () => {
        if (!cycle.strategy?.[i]) return;
        await record(as(owner.email), `${cycle.base}/objectives/${cycle.strategy[i]}/progress`, (progress) =>
          companyCheckIn(goal, progress, offset / daysBetween(cycle.start, cycle.end), when));
      });
    }
    t.addGroup(`${cycle.name} check-ins from ${ymd(when)}`, round);
  }
}

/** A few development goals for the personas early in the year; one moves to in progress later. */
function development(t, ctx, cycle) {
  const goals = {
    // Two that look nothing alike on 3.3's page: another skill, date and stage (user 2026-12-22).
    [P.EMPLOYEE]: [
      ["Lead a feature from design to release", 2, { actions: ["Agree the scope with Karim", "Run the design review", "Release it to a first client"], day: 180, started: true }],
      ["Run a client demo on my own", 0, { actions: ["Sit in on two demos", "Run one with Karim in the room", "Run one alone"] }],
    ],
    [P.PEER_A]: [["Mentor two junior developers", 4]],
    [P.PEER_C]: [["Get the LEED Green Associate certification", 1]],
    [P.PEER_B]: [["Train two new BIM modellers", 4]],
  };
  for (const [index, list] of Object.entries(goals)) {
    const person = ctx.byIndex(Number(index));
    const route = () => `${cycle.base}/people/${person.employeeId}/development`;
    // On `planning` they are there from the start: 3.2 shows them, it doesn't write them (B-548).
    t.add(moment(addDays(cycle.start, cycle.employeeDraft ? 0 : 40), 14), `${person.name} adds development goals`, async () => {
      for (const [title, value, more = {}] of list) {
        const current = await as(person.email).get(route());
        await as(person.email).post(`${route()}/goals`, {
          title, competencyId: ctx.values[value % ctx.values.length] ?? null, actions: more.actions ?? ["Agree the scope with my manager"],
          targetDate: ymd(addDays(cycle.start, more.day ?? 300)), status: more.started && cycle.employeeDraft ? "InProgress" : "NotStarted", expectedVersion: current.version,
        });
      }
    });
    t.add(moment(addDays(cycle.start, 150), 14), `${person.name} starts a development goal`, async () => {
      const current = await as(person.email).get(route());
      const goal = current.goals?.[0];
      if (!goal) return;
      await as(person.email).put(`${route()}/goals/${goal.id}`, {
        title: goal.title, competencyId: goal.competencyId ?? null, actions: goal.actions ?? [], targetDate: goal.targetDate ?? null,
        status: "InProgress", expectedVersion: current.version,
      });
    });
  }
}

function askForUpdate(t, ctx, cycle, when) {
  t.add(moment(when, 11), "The manager asks the employee for an update", async () => {
    const manager = as(ctx.byIndex(P.MANAGER).email);
    const plan = await manager.get(`${cycle.base}/plans/${cycle.plans[P.EMPLOYEE]}`);
    await manager.post(`${cycle.base}/plans/${plan.id}/update-requests`, { objectiveId: websiteGoal(plan).id, note: "How's the new website coming along?" });
  });
}

// ── The Year-end round ─────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Drafts the Year-end round with its questions, competencies and peers; `r` carries opensOn, selfDue and managerDue,
 * the year's own. Anyone without an active reviewer is left out.
 */
async function setUpRound(ctx, cycle, r, periodEnd) {
  const hr = ctx.admin();
  // The year drafts its own round two weeks ahead (B-678); one the scanner already drafted is the one set up.
  const drafted = (await hr.get(`${cycle.base}/review-rounds`)).find((x) => x.state === "Draft");
  r.id = drafted?.id ?? (await hr.post(`${cycle.base}/review-rounds`)).id; // drafted from the year (B-725)
  const library = await hr.get("/api/performance/settings/review-questions");
  const competencies = (await hr.get("/api/performance/settings/competencies")).filter((c) => c.state === "Active").map((c) => c.id);
  let round = await hr.get(`/api/performance/review-rounds/${r.id}`);
  round = await hr.put(`/api/performance/review-rounds/${r.id}`, {
    expectedVersion: round.version, name: "Year-end review", periodStart: round.periodStart, periodEnd: ymd(periodEnd),
    selfAssessmentEnabled: true, objectiveRatingsEnabled: true, calibrationEnabled: true,
    selfAssessmentDueDate: r.selfDue ? ymd(r.selfDue) : null, managerAssessmentDueDate: r.managerDue ? ymd(r.managerDue) : null,
    ...(r.opensOn ? { opensOn: ymd(r.opensOn) } : {}), competencyIds: competencies,
    peerInputEnabled: true, questionsEnabled: true, potentialEnabled: true,
    // The company's questions, the safety question among them (B-703).
    questionIds: library.filter((q) => q.state === "Active").map((q) => q.id),
  });
  const blocked = round.subjects.filter((s) => !s.isExcluded && s.readinessIssues?.length);
  if (blocked.length) await hr.put(`/api/performance/review-rounds/${r.id}/population`, {
    expectedVersion: round.version,
    subjects: blocked.map((s) => ({ participantId: s.participantId, isExcluded: true, exclusionReason: "No active reviewer this cycle", reviewerEmployeeId: s.reviewerEmployeeId })),
  });
}

/** A Year-end round drafted ahead, opening by itself on `opensOn` (or the day HR opens it): the one-sitting preset's. */
export function draftRound(t, ctx, cycle, when) {
  const opensOn = cycle.plan.reviewOpensOn;
  cycle.round = { opensOn, selfDue: cycle.plan.selfReviewsDueOn, managerDue: cycle.plan.managerReviewsDueOn };
  t.add(moment(when, 10), `HR drafts the Year-end review of ${cycle.name}`, () => setUpRound(ctx, cycle, cycle.round, opensOn));
}

// ── Meanwhile (B-395 act 2) ──────────────────────────────────────────────────────────────────────────────────────────
/**
 * While the presenters write the employee's, most of the company writes theirs, on today's real clock: about `share` of the
 * people (never the employee, whose review is written live) self-assess and their reviewer writes the review, with the story's
 * ratings, so calibration has real flags (the generous manager's generous 5s, the 5 against off-track goals). Returns how many of each.
 */
export async function writeReviewsNow(ctx, cycleId, share = 0.8, width = 6) {
  const done = { self: 0, manager: 0, skipped: 0 };
  const queue = ctx.participants.filter((p) => p.index !== P.EMPLOYEE && (hash("meanwhile", p.index) % 100) < share * 100);
  done.skipped = ctx.participants.length - 1 - queue.length;
  const worker = async () => {
    for (let person; (person = queue.shift());) {
      const me = as(person.email);
      const id = (await me.get(`/api/performance/reviews/workspace?cycle=${cycleId}`)).own?.reviewId;
      if (!id) continue;
      let review = await me.get(`/api/performance/reviews/${id}`);
      if (review.canEditSelfAssessment) {
        const own = Math.min(TOP, rating(ctx, person) + (hash("selfHigh", person.index) % 3 === 0 ? 1 : 0));
        await me.post(`/api/performance/reviews/${id}/self-assessment`, {
          expectedVersion: review.version, summary: "Most of what I set out to do landed; one objective moves to next year.", overallRating: own,
          items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: own,
            ...(item.kind === "Objective" ? { reflection: pickWords(GOAL_WORDS, `goal${item.itemId}`, person.index) } : {}) })),
          answers: review.questions.filter((q) => q.audience === "Person").map((q, i) => ({
            questionId: q.questionId, text: q.text === SAFETY_SELF_QUESTION ? pickWords(SAFETY_SELF_WORDS, "safety", person.index) : pickWords(SELF_WORDS, `self${i}`, person.index),
          })),
        });
        done.self++;
      }
      // The review names its reviewer: a manager changed during the year (waiting changes, moves) makes the story's guess wrong.
      const reviewerPerson = ctx.people?.find((p) => p.employeeId === review.reviewerEmployeeId) ?? ctx.reviewerOf(person);
      if (!reviewerPerson || (review.reviewerEmployeeId && reviewerPerson.employeeId !== review.reviewerEmployeeId)) { done.skipped++; continue; }
      const reviewer = as(reviewerPerson.email);
      review = await reviewer.get(`/api/performance/reviews/${id}`);
      if (!review.canEditManagerAssessment) continue;
      const value = rating(ctx, person);
      await reviewer.post(`/api/performance/reviews/${id}/manager-assessment`, {
        expectedVersion: review.version, overallRating: value,
        summary: pickWords(value >= 4 ? MANAGER_SUMMARY_HIGH : MANAGER_SUMMARY_MID, "summary", person.index),
        potential: review.potentialEnabled ? POTENTIAL[hash("potential", person.index) % POTENTIAL.length] : null,
        items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: value, assessment: "Consistent across the year." })),
        answers: review.questions.filter((q) => q.audience === "Manager").map((q, i) => ({
          questionId: q.questionId, text: q.text === SAFETY_QUESTION ? pickWords(SAFETY_WORDS, "safety", person.index) : pickWords(MANAGER_WORDS, `manager${i}`, person.index),
        })),
      });
      done.manager++;
    }
  };
  await Promise.all(Array.from({ length: width }, worker));
  return done;
}

// ── Conversations across the whole preset ──────────────────────────────────────────────────────────────────────────
/**
 * What Yasmine and Karim agree at every second 1:1, oldest first: it leads up to the website, so mid-year ends on the
 * marketing texts (the seventh) and the late year goes on to the site being live.
 */
const WEBSITE_TASKS = [
  "Pick five websites you like", "Check how many people contact us from the website", "Draw a first home page",
  "Show the home page to three colleagues", "Write down which pages we need", "Show the second version to the directors",
  "Ask marketing for the website texts", "Put the texts on the new pages", "Try the website on three phones",
  "Check every link before we go live", "Count the requests from the first two weeks",
];
/** What the director agrees with his managers. */
const TEAM_TASKS = [
  "Send me the plan for next month", "Call the client about the new dates", "Book the room for the client day",
  "Find someone to cover the holidays", "Write the job description for the new role", "Show me the first version on Thursday",
  "Thank the team for the last delivery", "Choose who goes to the training", "Check the budget with Finance",
  "Meet the new colleague this week", "Send the client our answer", "Agree the priorities with your team",
  "Ask IT for two more laptops", "Prepare three slides for the directors", "Visit the client with me",
  "Move the team meeting to Tuesdays", "Write down what we learned", "Share the holiday calendar",
  "Ask the team what slows them down", "Get a price from two suppliers", "Plan the handover", "Tell the client who their contact is",
  "List what is still open",
];
/** The task agreed at the `n`th 1:1 that ends with one. */
export const agreedTask = (otherIndex, n) =>
  otherIndex === P.EMPLOYEE ? WEBSITE_TASKS[n % WEBSITE_TASKS.length] : TEAM_TASKS[(n + otherIndex) % TEAM_TASKS.length];
/** What Yasmine brings to each 1:1 and what Karim notes about it, oldest first, on the same road to the website. */
const WEBSITE_TOPICS = [
  ["Where to start with the website", "Look at what others do first. No rush on the design."],
  ["Training budget", "One web design course. Karim asks HR for it."],
  ["The app is slow on Mondays", "Start with the opening screen. That's what people notice."],
  ["What clients say about our website", "They like our projects. They can't find how to contact us."],
  ["The first home page", "Good start. Too much text at the top."],
  ["Days off next month", "Two weeks off. Ines covers the support emails."],
  ["Comments on the design", "Everyone wants something different. Karim picks the three that matter."],
  ["Support emails", "The same questions every week. An answers page would help."],
  ["Running a client demo alone", "She sits in on two first."],
  ["The second version of the design", "Much better. The directors see it next."],
  ["Workload this month", "Too many small fixes at once. Omar takes two of them."],
  ["What the directors said", "They like it. They asked for fewer pages."],
  ["What to build next month", "The website comes first. The small app changes can wait."],
  ["After the design", "The design is agreed. Building starts this week."],
  ["How the building goes", "The home page is done. The project pages are next."],
  ["Ines's idea for the contact button", "Do it. It goes at the top of every page."],
  ["Working with marketing", "Easier since they talk every Monday."],
  ["Speed of the app", "Faster every month. Keep going."],
  ["Getting ready to go live", "Two pages left. Go live on a quiet morning."],
  ["The day we go live", "Early in the morning, with Karim there."],
  ["The first two weeks of the website", "No surprises. Requests are already coming in."],
  ["Next year", "She wants to lead a bigger project. Karim agrees."],
];
const TEAM_TOPICS = [
  ["Plan for next month", "Agreed the next two deliveries and who owns each."], ["Training budget", "One course this year, picked together next time."],
  ["Workload this month", "Too much at once. One delivery moves to next month."], ["Feedback from the client", "Happy with the last delivery. Two things to fix, both with owners."],
  ["The new colleague", "Settling in well. A first small project next week."], ["Holidays", "Two people at a time, no more."],
  ["What slows the team down", "Waiting for answers. One contact per client from now on."], ["Meetings", "Too many. The Thursday one goes."],
  ["Who could lead a project", "Two names. Both get a small one to start."], ["Late deliveries", "One left. The client knows and is fine with it."],
  ["The next client visit", "Going together. The team shows its own work."], ["Hiring", "One more person. The job goes out this month."],
  ["Working with the other teams", "Better since they share one plan."],
];

/** 1:1s, feedback, a feedback request and praise from `from` to `today`; the 1:1 that falls today stays upcoming. */
export function conversations(t, ctx, from, today) {
  const pairs = [[P.MANAGER, P.EMPLOYEE, "EveryTwoWeeks", 14], [P.DIRECTOR, P.MANAGER, "Weekly", 7], [P.DIRECTOR, P.GENEROUS, "Monthly", 28]];
  for (const [managerIndex, otherIndex, cadence, step] of pairs) {
    const manager = ctx.byIndex(managerIndex), other = ctx.byIndex(otherIndex);
    const meetings = Math.floor(daysBetween(from, today) / step);
    const first = addDays(today, -step * meetings); // a meeting lands on today for the fortnightly and weekly pairs
    const startAt = addDays(first, -3);
    const series = {};
    t.add(moment(startAt, 9), `${manager.name} starts 1:1s with ${other.name}`, async () => {
      const started = await as(manager.email).post("/api/performance/one-on-ones",
        { withEmployeeId: other.employeeId, cadence, firstMeetingAt: moment(first, 10) });
      series.id = started.id;
      (ctx.series ??= {})[`${managerIndex}:${otherIndex}`] = started.id;
      scheduleMeeting(started.upcoming);
      // Before their first 1:1 (the planning copy): what they agreed, so the AI's ideas for her plan offer her third goal (B-824).
      if (otherIndex === P.EMPLOYEE && meetings === 0) {
        await as(other.email).post(`/api/performance/one-on-ones/meetings/${started.upcoming.id}/agenda`,
          { id: crypto.randomUUID(), text: "Our website looks old and few people contact us from it" });
        // How they'd do it, so the idea comes with the steps the later copies carry.
        await as(other.email).post(`/api/performance/one-on-ones/meetings/${started.upcoming.id}/agenda`,
          { id: crypto.randomUUID(), text: WEBSITE_HOW });
        await as(other.email).post(`/api/performance/one-on-ones/${started.id}/actions`,
          { id: crypto.randomUUID(), text: WEBSITE_GOAL, ownerEmployeeId: other.employeeId, dueDate: null });
      }
    });
    let n = 0;
    const scheduleMeeting = (upcoming) => {
      if (!upcoming || upcoming.scheduledAt.slice(0, 10) >= ymd(today)) return;
      const at = new Date(upcoming.scheduledAt);
      const k = n++;
      // The topic they add and what was written down about it.
      const hers = otherIndex === P.EMPLOYEE;
      const topics = hers ? WEBSITE_TOPICS : TEAM_TOPICS;
      const talked = topics[(k + (hers ? 0 : otherIndex)) % topics.length];
      const itemId = crypto.randomUUID();
      let added = false;
      t.add(new Date(at.getTime() - 20 * 3_600_000).toISOString(), `${other.name} adds to the 1:1 agenda`, async () => {
        // Performance's own job, on the real clock, may have completed this past meeting already (a long build makes that
        // likelier); the meeting then goes without its agenda line and its note.
        try {
          await as(other.email).post(`/api/performance/one-on-ones/meetings/${upcoming.id}/agenda`,
            { id: itemId, text: talked[0] });
          added = true;
        } catch (error) {
          if (!/WrongState/.test(error.message)) throw error;
        }
      });
      // A 1:1 lasts 30 minutes and completes itself; its notes stay open until the next one (slice 6).
      t.add(new Date(at.getTime() + 45 * 60_000).toISOString(), `${manager.name} holds the 1:1 with ${other.name}`, async () => {
        const m = `/api/performance/one-on-ones/meetings/${upcoming.id}`;
        if (added) await as(manager.email).put(`${m}/agenda/${itemId}/note`,
          { text: talked[1], expectedRevision: 0 });
        // Every action the report took at an earlier 1:1 is done by this one (B-476: one used to stay open for a year and a half).
        const before = await as(other.email).get(`/api/performance/one-on-ones/${series.id}`);
        const open = new Map([before.upcoming, ...(before.past ?? [])].flatMap((meeting) => meeting?.actions ?? [])
          .filter((a) => !a.done && a.ownerEmployeeId === other.employeeId && a.createdInMeetingAt < upcoming.scheduledAt).map((a) => [a.id, a]));
        for (const action of open.values())
          await as(other.email).put(`/api/performance/one-on-ones/${series.id}/actions/${action.id}/done`, { done: true });
        if (k % 2 === 0) await as(manager.email).post(`/api/performance/one-on-ones/${series.id}/actions`,
          { id: crypto.randomUUID(), text: agreedTask(otherIndex, k / 2), ownerEmployeeId: other.employeeId, dueDate: ymd(addDays(at, 5)) });
        // The 1:1 completes itself on the demo clock (B-476): Performance's own job would complete it on the real one and
        // book the next one after today. If the job got there first, the next one is moved back to where the rhythm puts it.
        await as(manager.email).post(`/api/performance/one-on-ones/${series.id}/demo/complete-over`, {});
        let latest = await as(manager.email).get(`/api/performance/one-on-ones/${series.id}`);
        const due = new Date(at.getTime() + step * DAY).toISOString();
        if (latest.upcoming && latest.upcoming.id !== upcoming.id && latest.upcoming.scheduledAt > due && due.slice(0, 10) < ymd(today))
          latest = await as(manager.email).put(`/api/performance/one-on-ones/meetings/${latest.upcoming.id}/schedule`, { scheduledAt: due, expectedVersion: latest.upcoming.version });
        scheduleMeeting(latest.upcoming?.id === upcoming.id ? null : latest.upcoming);
      });
    };
  }

  // Feedback and praise: a few each month among the cast and the manager's team.
  const circle = [P.EMPLOYEE, P.PEER_A, P.PEER_B, P.PEER_C, P.MANAGER, P.GENEROUS, P.ADMIN, ...ctx.reportsOf(P.MANAGER).map((p) => p.index)]
    .filter((v, i, all) => all.indexOf(v) === i);
  for (let d = addDays(from, 10), k = 0; d < today; d = addDays(d, 9), k++) {
    const giver = ctx.byIndex(circle[hash("giver", k) % circle.length]);
    const others = circle.filter((x) => x !== giver.index);
    const receiver = ctx.byIndex(others[hash("receiver", k) % others.length]);
    if (k % 3 === 2) {
      const extra = ctx.byIndex(others[(hash("receiver", k) + 1) % others.length]);
      t.add(moment(d, 15), `${giver.name} praises ${receiver.name}`, async () => {
        await as(giver.email).post("/api/performance/praise", {
          id: crypto.randomUUID(), recipientEmployeeIds: k % 2 ? [receiver.employeeId] : [receiver.employeeId, extra.employeeId],
          valueId: ctx.praiseValues[k % ctx.praiseValues.length], message: PRAISE[Math.floor(k / 3) % PRAISE.length],
        });
      });
    } else {
      t.add(moment(d, 16), `${giver.name} gives ${receiver.name} feedback`, async () => {
        await as(giver.email).post("/api/performance/feedback", {
          id: crypto.randomUUID(), receiverEmployeeId: receiver.employeeId, visibility: k % 5 === 1 ? "ManagerOnly" : "Shared",
          competencyId: k % 2 ? ctx.values[k % ctx.values.length] : null, message: FEEDBACK[(k - Math.floor((k + 1) / 3)) % FEEDBACK.length],
        });
      });
    }
  }
}

/**
 * 1:1s across the company (D-163): most managers meet each of their people from the year's first weeks, every two weeks
 * or monthly (managers with their own director monthly). The manager's team all meet. Meetings complete on their own
 * dates; no agenda or notes (the cast's pairs in `conversations` carry those).
 */
export function teamOneOnOnes(t, ctx, from, today) {
  const cast = new Set([`${P.MANAGER}:${P.EMPLOYEE}`, `${P.DIRECTOR}:${P.MANAGER}`, `${P.DIRECTOR}:${P.GENEROUS}`]);
  const step = (at, cadence) => {
    const next = new Date(at);
    if (cadence === "Monthly") next.setUTCMonth(next.getUTCMonth() + 1);
    else next.setUTCDate(next.getUTCDate() + (cadence === "Weekly" ? 7 : 14));
    return next;
  };
  for (const person of ctx.people) {
    const manager = person.managerIndex ? ctx.byIndex(person.managerIndex) : null;
    if (!manager || cast.has(`${manager.index}:${person.index}`)) continue;
    if (manager.index !== P.MANAGER && hash("meets", person.index) % 100 >= 85) continue;
    const leads = ctx.people.some((p) => p.managerIndex === person.index);
    const cadence = leads || hash("cadence", person.index) % 4 === 0 ? "Monthly" : "EveryTwoWeeks";
    let first = addDays(from, 2 + (hash("firstOneOnOne", person.index) % 20));
    while ([0, 6].includes(first.getUTCDay())) first = addDays(first, 1);
    first = new Date(moment(first, 9 + (person.index % 8), (person.index % 2) * 30));
    const series = {};
    t.addBatched("1:1s start", moment(addDays(first, -3), 9), `${manager.name} starts 1:1s with ${person.name}`, async () => {
      const started = await as(manager.email).post("/api/performance/one-on-ones",
        { withEmployeeId: person.employeeId, cadence, firstMeetingAt: first.toISOString() });
      series.id = started.id;
    });
    for (let at = first; ymd(at) < ymd(today); at = step(at, cadence)) {
      const meetingAt = at;
      const next = step(at, cadence);
      t.addBatched("1:1s held", new Date(meetingAt.getTime() + 45 * 60_000).toISOString(), `${manager.name}'s 1:1 with ${person.name}`, async () => {
        const me = as(manager.email);
        const route = `/api/performance/one-on-ones/${series.id}`;
        if (await me.post(`${route}/demo/complete-over`, {})) return;
        // Performance's own job got there first on the real clock and booked the next one after today: put it back on the rhythm.
        const latest = await me.get(route);
        if (latest.upcoming && latest.upcoming.scheduledAt > next.toISOString() && ymd(next) < ymd(today))
          await me.put(`/api/performance/one-on-ones/meetings/${latest.upcoming.id}/schedule`, { scheduledAt: next.toISOString(), expectedVersion: latest.upcoming.version });
      });
    }
  }
}

/** Everyone reads what they had by `when`, so the bell shows only the last days. */
export function readNotifications(t, ctx, when) {
  t.add(moment(when, 18), "Everyone reads their notifications", async () => {
    for (const person of ctx.people) await as(person.email).post("/api/performance/notifications/read", { all: true });
  });
}
