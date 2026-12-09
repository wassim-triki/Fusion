// One performance year of the company (demo-company.json) as dated steps (design D9–D11 of add-demo-presets-seeder). Every step is a product
// API call made by the person who would act, at its own moment: the timeline runs steps in date order with the demo
// clock set to that moment, and stops at `until` (the build's real now), so nothing is written in the future.
// Choices that vary between people (who is late, who is at risk, who rates high) are deterministic by employee index.
import crypto from "node:crypto";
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

const COMPANY = [
  ["Deliver every study and site milestone on time", "Hand clients their studies, permits and site milestones on the dates we committed to.", 90, "% on time"],
  ["Make every site we supervise safer", "Audit every active site for safety each quarter and close what we find.", 100, "% of sites audited"],
  ["Grow Tunisian engineering talent", "Give every engineer the skills, certifications and career path that keep them with us.", 85, "% with a growth plan"],
];
const TEAM = {
  [P.MANAGER]: { title: "Cut design revisions after client review by 30%", parent: 0, measurement: { method: "NumericTarget", baseline: 20, target: 14, unit: "revisions a quarter", direction: "Decrease" } },
  [P.GENEROUS]: { title: "Hand over every MEP design with its BIM model", parent: 0, measurement: { method: "ManualPercentage" } },
  [P.ADMIN]: { title: "Give every engineer a growth plan", parent: 2, measurement: { method: "ManualPercentage" } },
};
const FIRST = [
  ["Deliver my project's studies on schedule", 0, 100, "%"], ["Cut design check turnaround", 10, 5, "days"],
  ["Raise client satisfaction on delivered studies", 70, 90, "CSAT"], ["Model every new project in BIM", 30, 90, "% of projects"],
  ["Close the year's site safety findings", 0, 12, "findings"], ["Grow fees from repeat clients", 0, 15, "% growth"],
];
const SECOND = ["Improve the quality of design submissions", "Get site reports out the same week", "Document the team's calculation templates",
  "Shorten internal design checks", "Give clients estimates they can rely on", "Share one method with another team"];
const THIRD = ["Deliver the hospital extension's structural package", "Move the team to the new BIM standard", "Finish the Eurocode refresher",
  "Set up the site inspection app", "Roll out the new bid templates"];
const MILESTONES = [["Plan agreed", 30, 75], ["First submission", 30, 180], ["Handover", 40, 300]];
const NOTES = {
  AtRisk: ["Two rounds of client comments came back late; recovering next month.", "The geotechnical survey is late; the design moves a month.",
    "Waiting on the client's sign-off before the next submission."],
  OffTrack: ["The permit is stuck at the municipality; replanning with the client.",
    "Lost two engineers to the site emergency; this goal needs a new date."],
};
const PRAISE = [
  "Kept two submissions on track while covering design checks for the Sfax team.",
  "The site safety drill was the best we have run. Clear roles, and every finding has an owner.",
  "Thank you for running the BIM sessions. New joiners modelled their first floor in a week.",
  "Your load check caught the error before the client did. Quick, quiet and thorough.",
  "Handing over three MEP packages with their models in a month is real progress.",
];
const FEEDBACK = [
  "Your site report was clear and fair. The supervision team now uses it as the template.",
  "The milestone breakdown made the risk visible early. Keep flagging blockers this way.",
  "The client workshop ran long; a tighter agenda would have left time for decisions.",
  "Thanks for pairing on the clash detection. The model has been clean all week.",
];

// Per objective: how the year goes. Most on track; the employee's first objective is at risk; one of the manager's people is off
// track on everything but is rated top (the rating that disagrees with its results).
function profile(ctx, index, objective) {
  if (index === P.EMPLOYEE && objective === 0) return "AtRisk";
  if (index === ctx.disagreeing) return "OffTrack";
  const h = hash("profile", index, objective) % 100;
  return h < 70 ? "OnTrack" : h < 88 ? "AtRisk" : h < 96 ? "OffTrack" : "Silent";
}

function rating(ctx, person) {
  if (person.index === ctx.disagreeing) return 5;
  if (person.index === P.EMPLOYEE) return 4;
  // A believable spread (about 10% 5, 30% 4, 45% 3, 13% 2, 2% 1), held at 3 for anyone with an objective off track.
  const h = hash("rating", person.index) % 100;
  let r = h < 10 ? 5 : h < 40 ? 4 : h < 85 ? 3 : h < 98 ? 2 : 1;
  if ([0, 1, 2].some((o) => profile(ctx, person.index, o) === "OffTrack")) r = Math.min(r, 3);
  if (person.managerIndex === P.GENEROUS) r = Math.min(5, r + 1); // the generous manager
  return r;
}

const POTENTIAL = ["Growing", "High", "Developing", "Growing", "Growing"];
// What reviewers and people write, varied per person so a calibration page doesn't read one sentence fourteen times.
const MANAGER_WORDS = [
  "Keep owning packages end to end.", "Take the lead on next year's client proposals.", "Mentor the two new joiners in the team.",
  "Turn the site reports into a team habit.", "Spend more time with clients early in a project.", "Pick one goal to stretch on, not three.",
  "Share what you learn in the monthly technical review.", "Plan the handovers before the deadline, not after.",
];
const SELF_WORDS = [
  "Taking a structural package from concept to permit.", "The client workshop that turned a complaint into a renewal.", "Cutting our design check time in half.",
  "Covering for the team during the summer without missing a submission.", "The onboarding guide new joiners now use.", "Getting the safety audit closed a month early.",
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
    participants: people.filter((p) => p.index !== 1),
    reviewerOf: (p) => byIndex(p.managerIndex),
    disagreeing: managersOthers[0]?.index ?? null,
    admin: () => as(byIndex(P.ADMIN).email),
    values: [],
    praiseValues: [],
    cycles: {},
  };
}

/** Competencies the reviews rate (and growth goals and feedback name), and the company's values praise is tagged with; once per preset. */
export function companySetup(t, ctx, when) {
  const competencies = [
    ["Technical Rigour", "Gets the calculations, codes and checks right the first time.", ["Checks their own work against the codes", "Asks for a second check where the risk is high"]],
    ["Safety First", "Puts the safety of people on site, and of those who will use the building, first.", ["Raises hazards early", "Follows through until a finding is closed"]],
    ["Client Partnership", "Works with clients to shape designs that are useful, buildable and on budget.", ["Listens for the need behind the request", "Sets clear expectations and closes feedback loops"]],
    ["Coordination", "Works across disciplines so structure, services and architecture fit together.", ["Shares models and changes early", "Resolves clashes with the other trades"]],
    ["Growing Others", "Helps colleagues learn and take on more.", ["Explains the why behind a design choice", "Gives juniors real work with support"]],
  ];
  t.add(moment(when, 9), "HR sets up the competencies", async () => {
    for (const [name, description, behaviors] of competencies)
      await ctx.admin().post("/api/performance/settings/competencies", { name, description, behaviors });
    ctx.values = (await ctx.admin().get("/api/performance/settings/competencies")).filter((c) => c.state === "Active").map((c) => c.id);
    ctx.praiseValues = (await ctx.admin().get("/api/performance/values")).map((v) => v.id);
  });
}

// ── A cycle ────────────────────────────────────────────────────────────────────────────────────────────────────────
const cycleVersion = async (session, cycle) => (await session.get(`/api/performance/cycles/${cycle.id}`)).cycle.version;

/** Draft with its steps planned and company objectives: ready to launch (everyone in Core HR with a manager is in). */
function prepareCycle(t, ctx, cycle, when) {
  t.add(moment(when, 9), `HR prepares ${cycle.name}`, async () => {
    const hr = ctx.admin();
    const created = await hr.post("/api/performance/cycles", {
      name: cycle.name, startDate: ymd(cycle.start), endDate: ymd(cycle.end), planningDeadline: ymd(cycle.deadline),
      description: `Annual performance and growth cycle for ${FIRM.name}.`,
      plan: {
        // The round follows the plan (B-678): its opening and due dates are the year's own.
        reviewOpensOn: ymd(cycle.round?.launch ?? cycle.round?.opensOn ?? addDays(cycle.end, -45)),
        resultsOutOn: ymd(cycle.round?.release ?? addDays(cycle.end, -14)),
        midYearCheckInOn: ymd(cycle.checkInOn ?? addDays(cycle.start, 182)),
        selfReviewsDueOn: cycle.round?.selfDue ? ymd(cycle.round.selfDue) : null,
        managerReviewsDueOn: cycle.round?.managerDue ? ymd(cycle.round.managerDue) : null, calibrationOn: null,
        joinersJoin: true, droppedCompanyGoalIds: [],
      },
    });
    cycle.id = created.id ?? created.cycle?.id;
    cycle.base = `/api/performance/cycles/${cycle.id}`;
    cycle.strategy = [];
    for (const [title, description, target, unit] of COMPANY) {
      const objective = await hr.post(`${cycle.base}/strategy`, {
        title, description, accountablePersonId: ctx.byIndex(P.ADMIN).employeeId,
        startDate: ymd(cycle.start), endDate: ymd(cycle.end), publish: true, expectedVersion: await cycleVersion(hr, cycle),
        measurement: { method: "NumericTarget", baseline: 0, target, unit, direction: "Increase", milestones: [] },
      });
      cycle.strategy.push(objective.id);
    }
  });
}

/** A Draft for next year, its steps planned, so it launches with one click. */
export function draftCycle(t, ctx, cycle, when) {
  ctx.cycles[cycle.key] = cycle;
  prepareCycle(t, ctx, cycle, when);
}

/**
 * One cycle from preparation to wherever `until` stops it.
 * cycle: { key, name, start, end, deadline, cadence: 30|90, round?: { launch, selfDue, managerDue, calibration, release? },
 *          askUpdateAt? }. Nobody closes a year: it ends when the next one launches.
 */
export function runCycle(t, ctx, cycle) {
  ctx.cycles[cycle.key] = cycle;
  cycle.plans = {};
  prepareCycle(t, ctx, cycle, addDays(cycle.start, -10));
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
  if (cycle.round) reviewRound(t, ctx, cycle);
}

function teamObjectives(t, ctx, cycle, when) {
  cycle.team = {};
  t.add(moment(when, 11), "HR publishes the team objectives", async () => {
    const hr = ctx.admin();
    for (const [ownerIndex, spec] of Object.entries(TEAM)) {
      const owner = ctx.byIndex(Number(ownerIndex));
      const me = (await as(owner.email).get("/api/corehr/workforce/me")).employee;
      const created = await hr.post(`${cycle.base}/goals`, {
        orgUnitId: me.orgUnit.orgUnitId, orgUnitName: me.orgUnit.name, title: spec.title, description: null,
        accountablePersonId: owner.employeeId, parentObjectiveId: cycle.strategy[spec.parent], startDate: null, endDate: null,
        progressSource: "Direct", measurement: spec.measurement, expectedVersion: await cycleVersion(hr, cycle),
      });
      await hr.post(`${cycle.base}/goals/${created.node.id}/publish`, { expectedVersion: created.node.version });
      cycle.team[ownerIndex] = created.node.id;
    }
  });
}

function objectivesFor(ctx, cycle, person) {
  const first = FIRST[hash("first", person.index) % FIRST.length];
  const parent = cycle.team[person.managerIndex] ?? cycle.strategy[person.index % 3];
  return [
    { title: first[0], description: null, parentObjectiveId: parent, startDate: null, endDate: null, planWeight: 40,
      measurement: { method: "NumericTarget", baseline: first[1], target: first[2], unit: first[3], direction: first[2] >= first[1] ? "Increase" : "Decrease", milestones: [] } },
    { title: SECOND[hash("second", person.index) % SECOND.length], description: null, startDate: null, endDate: null,
      // About two in five also tie their second objective to company direction.
      parentObjectiveId: hash("aligned2", person.index) % 5 < 2 ? cycle.strategy[(person.index + 1) % 3] : null,
      planWeight: 35, measurement: { method: "ManualPercentage" } },
    { title: THIRD[hash("third", person.index) % THIRD.length], description: null, parentObjectiveId: null, startDate: null, endDate: null,
      planWeight: 25, measurement: { method: "WeightedMilestones", milestones: MILESTONES.map(([title, weight, at]) => ({ title, weight, dueDate: ymd(addDays(cycle.start, at)) })) } },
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

  t.addBatched(`${cycle.name} plans`, moment(addDays(s, plan.write), hour), `${person.name} writes a plan`, async () => {
    let written = await me.post(`${base()}/plan`, { expectedVersion: await cycleVersion(me, cycle) });
    // Goals carried from last year wait in the draft; this cast writes its own year, so they drop them.
    for (const carried of written.objectives ?? [])
      written = await me.call("DELETE", `${base()}/plan/objectives/${carried.id}`, { expectedVersion: written.version });
    for (const objective of objectivesFor(ctx, cycle, person))
      written = await me.post(`${base()}/plan/objectives`, { ...objective, expectedVersion: written.version });
    cycle.plans[i] = written.id;
  });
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
  const pct = Math.min(100, Math.round(100 * elapsed * (status === "OnTrack" ? 1.05 : status === "AtRisk" ? 0.75 : 0.45)));
  const note = status === "OnTrack" ? null : NOTES[status][hash("note", person.index, index, when) % NOTES[status].length];
  const body = { expectedVersion: progress.version, percentage: null, numericActual: null, milestones: null, status, contextNote: note, isCorrection: false, evidence: [] };
  const m = objective.measurement ?? {};
  if (m.method === "NumericTarget") body.numericActual = Math.round((m.baseline + ((m.target - m.baseline) * pct) / 100) * 10) / 10;
  else if (m.method === "WeightedMilestones") {
    const due = (progress.milestones ?? []).filter((x) => !x.isCompleted && x.dueDate && x.dueDate <= ymd(when));
    const done = status === "OffTrack" ? due.slice(0, (progress.milestones ?? []).every((x) => !x.isCompleted) ? 1 : 0) : due;
    // Nothing newly due: a status-only check-in.
    if (done.length) body.milestones = done.map((x) => ({ milestoneId: x.id, completed: true }));
  } else body.percentage = pct;
  return body;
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
        for (const [index, objective] of plan.objectives.entries()) {
          if (profile(ctx, person.index, index) === "Silent") continue;
          const route = `${cycle.base}/objectives/${objective.id}/progress`;
          await record(me, route, (progress) => progressInput(ctx, cycle, person, index, objective, progress, when));
        }
      });
    }
    // Team objective owners report on their team objective at the same rhythm.
    for (const ownerIndex of Object.keys(TEAM)) {
      const owner = ctx.byIndex(Number(ownerIndex));
      add(moment(when, 17), `${owner.name} checks in on the team objective`, async () => {
        const route = `${cycle.base}/objectives/${cycle.team[ownerIndex]}/progress`;
        const status = ownerIndex === String(P.GENEROUS) && offset > 120 ? "AtRisk" : "OnTrack";
        const pct = Math.min(100, Math.round((100 * offset) / daysBetween(cycle.start, cycle.end)));
        const m = TEAM[ownerIndex].measurement;
        await record(as(owner.email), route, (progress) => ({
          expectedVersion: progress.version, milestones: null, isCorrection: false, evidence: [], status,
          contextNote: status === "AtRisk" ? "The pump supplier slipped; three buildings still wait for their MEP drawings." : null,
          percentage: m.method === "ManualPercentage" ? pct : null,
          numericActual: m.method === "NumericTarget" ? Math.round(m.baseline + ((m.target - m.baseline) * pct) / 100) : null,
        }));
      });
    }
    t.addGroup(`${cycle.name} check-ins from ${ymd(when)}`, round);
  }
}

/** A few development goals for the personas early in the year; one moves to in progress later. */
function development(t, ctx, cycle) {
  const goals = {
    [P.EMPLOYEE]: [["Lead a client submission end to end", 2], ["Present the new calculation templates at the technical review", 1]],
    [P.PEER_A]: [["Coach two junior structural engineers", 4]],
    [P.PEER_C]: [["Get the LEED Green Associate certification", 1]],
    [P.PEER_B]: [["Train two new BIM modellers", 4]],
  };
  for (const [index, list] of Object.entries(goals)) {
    const person = ctx.byIndex(Number(index));
    const route = () => `${cycle.base}/people/${person.employeeId}/development`;
    t.add(moment(addDays(cycle.start, 40), 14), `${person.name} adds development goals`, async () => {
      for (const [title, value] of list) {
        const current = await as(person.email).get(route());
        await as(person.email).post(`${route()}/goals`, {
          title, competencyId: ctx.values[value % ctx.values.length] ?? null, actions: ["Agree the scope with my manager"],
          targetDate: ymd(addDays(cycle.start, 300)), status: "NotStarted", expectedVersion: current.version,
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
    await manager.post(`${cycle.base}/plans/${plan.id}/update-requests`, { objectiveId: plan.objectives[1].id, note: "Where is this at after the client's design change?" });
  });
}

// ── The Year-end round ─────────────────────────────────────────────────────────────────────────────────────────────
const PEERS = { [P.EMPLOYEE]: [P.PEER_A, P.PEER_B, P.PEER_C], [P.PEER_A]: [P.PEER_C, P.EMPLOYEE, P.PEER_B], [P.MANAGER]: [P.GENEROUS, P.PEER_A, P.PEER_C] };
const PEER_WORDS = [
  "Turns vague client comments into clear design changes.",
  "Share plans earlier; we found out about the survey delay from the client.",
  "Calm in submission week; the one people ask when the model breaks.",
];

/**
 * Round dates: launch, selfDue, managerDue; `release` (when set) runs calibration, release, acknowledgements and the
 * round's close; without it the round is left running (the year-end preset).
 */
/**
 * Drafts the Year-end round with its questions, competencies and peers; `r` carries selfDue/managerDue (or opensOn, when
 * the round opens by itself and its due dates follow from that day). Anyone without an active reviewer is left out.
 */
async function setUpRound(ctx, cycle, r, periodEnd) {
  const hr = ctx.admin();
  // The year drafts its own round two weeks ahead (B-678); one the scanner already drafted is the one set up.
  const drafted = (await hr.get(`${cycle.base}/review-rounds`)).find((x) => x.state === "Draft");
  r.id = drafted?.id ?? (await hr.post(`${cycle.base}/review-rounds`, { name: "Year-end review", periodStart: ymd(cycle.start), periodEnd: ymd(periodEnd) })).id;
  const library = await hr.get("/api/performance/settings/review-questions");
  const pick = (audience, n) => library.filter((q) => q.audience === audience && q.state === "Active").slice(0, n).map((q) => q.id);
  const competencies = (await hr.get("/api/performance/settings/competencies")).filter((c) => c.state === "Active").map((c) => c.id);
  let round = await hr.get(`/api/performance/review-rounds/${r.id}`);
  round = await hr.put(`/api/performance/review-rounds/${r.id}`, {
    expectedVersion: round.version, name: "Year-end review", periodStart: round.periodStart, periodEnd: round.periodEnd,
    selfAssessmentEnabled: true, objectiveRatingsEnabled: true, calibrationEnabled: true,
    selfAssessmentDueDate: r.selfDue ? ymd(r.selfDue) : null, managerAssessmentDueDate: r.managerDue ? ymd(r.managerDue) : null,
    ...(r.opensOn ? { opensOn: ymd(r.opensOn) } : {}), competencyIds: competencies,
    peerInputEnabled: true, questionsEnabled: true, potentialEnabled: true,
    questionIds: [...pick("Person", 3), ...pick("Manager", 2), ...pick("Peer", 3)],
  });
  const blocked = round.subjects.filter((s) => !s.isExcluded && s.readinessIssues?.length);
  if (blocked.length) await hr.put(`/api/performance/review-rounds/${r.id}/population`, {
    expectedVersion: round.version,
    subjects: blocked.map((s) => ({ participantId: s.participantId, isExcluded: true, exclusionReason: "No active reviewer this cycle", reviewerEmployeeId: s.reviewerEmployeeId })),
  });
}

/** A Year-end round drafted ahead, opening by itself on `opensOn` (or the day HR opens it): the one-sitting preset's. */
export function draftRound(t, ctx, cycle, when, opensOn) {
  cycle.round = { opensOn };
  t.add(moment(when, 10), `HR drafts the Year-end review of ${cycle.name}`, () => setUpRound(ctx, cycle, cycle.round, opensOn));
}

function reviewRound(t, ctx, cycle) {
  const r = cycle.round;
  const hr = () => ctx.admin();
  r.reviews = {};
  t.add(moment(addDays(r.launch, -2), 10), `HR sets up the Year-end review of ${cycle.name}`, () => setUpRound(ctx, cycle, r, r.launch));
  t.add(moment(r.launch, 9), "HR launches the Year-end review", async () => {
    const round = await hr().get(`/api/performance/review-rounds/${r.id}`);
    await hr().post(`/api/performance/review-rounds/${r.id}/launch`, { expectedVersion: round.version });
  });

  const reviewOf = async (person) => (r.reviews[person.index] ??= (await as(person.email).get(`/api/performance/reviews/workspace?cycle=${cycle.id}`)).own?.reviewId);

  // Peers: Fusion asks three at launch (D-40); for the personas the manager sets who the story needs the day after.
  for (const [subjectIndex, peers] of Object.entries(PEERS)) {
    const subject = ctx.byIndex(Number(subjectIndex));
    t.add(moment(addDays(r.launch, 1), 10), `${ctx.reviewerOf(subject).name} sets ${subject.name}'s peers`, async () => {
      const reviewer = as(ctx.reviewerOf(subject).email);
      const review = await reviewer.get(`/api/performance/reviews/${await reviewOf(subject)}`);
      if (review.canChangePeers) await reviewer.put(`/api/performance/reviews/${review.id}/peers`,
        { expectedVersion: review.version, employeeIds: peers.map((p) => ctx.byIndex(p).employeeId) });
    });
    peers.forEach((peerIndex, n) => {
      const peer = ctx.byIndex(peerIndex);
      t.add(moment(addDays(r.launch, 3 + n), 15), `${peer.name} answers about ${subject.name}`, async () => {
        const ask = (await as(peer.email).get(`/api/performance/reviews/workspace?cycle=${cycle.id}`)).askedOfYou
          .find((a) => a.subjectDisplayName === subject.name && a.state === "Open");
        if (!ask) return;
        const request = await as(peer.email).get(`/api/performance/peer-requests/${ask.requestId}`);
        await as(peer.email).post(`/api/performance/peer-requests/${request.id}/send`,
          { answers: request.questions.map((q, i) => ({ questionId: q.questionId, text: PEER_WORDS[(i + n) % PEER_WORDS.length] })) });
      });
    });
  }

  // Self-assessments over the window; while the round is still running, about one in five is left to write, the employee's
  // among them. Each reviewer writes the review the same afternoon.
  const window = Math.max(2, daysBetween(r.launch, r.selfDue) - 1);
  for (const person of ctx.participants) {
    const holdBack = !r.release && (person.index === P.EMPLOYEE || hash("selfLate", person.index) % 100 < 19);
    const selfDay = holdBack ? addDays(r.selfDue, 1) : addDays(r.launch, 1 + (hash("self", person.index) % Math.min(window, 9)));
    const me = as(person.email);
    t.add(moment(selfDay, 10 + (person.index % 6)), `${person.name} self-assesses`, async () => {
      const id = await reviewOf(person);
      if (!id) return;
      const review = await me.get(`/api/performance/reviews/${id}`);
      if (!review.canEditSelfAssessment) return;
      const own = Math.min(5, rating(ctx, person) + (hash("selfHigh", person.index) % 3 === 0 ? 1 : 0));
      await me.post(`/api/performance/reviews/${id}/self-assessment`, {
        expectedVersion: review.version, summary: "Most of what I set out to do landed; one objective moves to next year.", overallRating: own,
        items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: own,
          ...(item.kind === "Objective" ? { reflection: "Delivered the main milestones; the last one waits on another team." } : {}) })),
        answers: review.questions.filter((q) => q.audience === "Person").map((q, i) => ({ questionId: q.questionId, text: pickWords(SELF_WORDS, `self${i}`, person.index) })),
      });
    });
    // In a round that runs to release, a few reviews come in the day after they were due, still before calibration.
    const late = r.release && !Object.values(P).includes(person.index) && hash("managerLate", person.index) % 100 < 7;
    t.add(late ? moment(addDays(r.managerDue, 1), 8) : moment(selfDay, 17, 30), `${ctx.reviewerOf(person).name} reviews ${person.name}`, async () => {
      const reviewer = as(ctx.reviewerOf(person).email);
      const id = await reviewOf(person);
      if (!id) return;
      const review = await reviewer.get(`/api/performance/reviews/${id}`);
      if (!review.canEditManagerAssessment) return;
      const value = rating(ctx, person);
      await reviewer.post(`/api/performance/reviews/${id}/manager-assessment`, {
        expectedVersion: review.version, overallRating: value,
        summary: pickWords(value >= 4 ? MANAGER_SUMMARY_HIGH : MANAGER_SUMMARY_MID, "summary", person.index),
        potential: review.potentialEnabled ? POTENTIAL[hash("potential", person.index) % POTENTIAL.length] : null,
        items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: value, assessment: "Consistent across the year." })),
        answers: review.questions.filter((q) => q.audience === "Manager").map((q, i) => ({ questionId: q.questionId, text: pickWords(MANAGER_WORDS, `manager${i}`, person.index) })),
      });
    });
  }
  if (!r.release) return;

  // Calibration by exception (D-35): HR looks only at the flagged reviews, brings the generous manager's flagged top ratings down
  // with a reason and keeps the rest; then releases every review, people acknowledge over a week, and the round closes.
  const R = r.release;
  const calibration = () => `/api/performance/review-rounds/${r.id}/calibration`;
  t.add(moment(addDays(R, -4), 14), "HR looks at the flagged reviews", async () => {
    const { flagged } = await hr().get(calibration());
    for (const card of flagged.filter((c) => !c.decision)) {
      const generous = card.reviewerEmployeeId === ctx.byIndex(P.GENEROUS).employeeId && card.rating === 5;
      await hr().put(`${calibration()}/subjects/${card.reviewId}/decision`, generous
        ? { rating: 4, reason: "Strong delivery, but the year's main goal is behind; 4 reflects it.", expectedVersion: card.version }
        : { rating: card.rating, reason: null, expectedVersion: card.version });
    }
  });
  t.add(moment(R, 9), "HR releases the results", async () => {
    const round = await hr().get(`/api/performance/review-rounds/${r.id}`);
    await hr().post(`/api/performance/review-rounds/${r.id}/finalize`, { expectedVersion: round.version });
  });
  for (const person of ctx.participants) {
    if (hash("noAck", person.index) % 10 === 0 && person.index !== P.EMPLOYEE) continue; // about one in ten never acknowledges
    t.add(moment(addDays(R, 1 + (hash("ack", person.index) % 6)), 11), `${person.name} acknowledges`, async () => {
      const id = await reviewOf(person);
      if (id) await as(person.email).post(`/api/performance/reviews/${id}/acknowledge`, { comment: hash("ackNote", person.index) % 3 ? null : "Thanks. Agreed on the focus for next year." });
    });
  }
  // The round closes itself once results are out (B-405 slice 2); nothing to close by hand.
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
        const own = Math.min(5, rating(ctx, person) + (hash("selfHigh", person.index) % 3 === 0 ? 1 : 0));
        await me.post(`/api/performance/reviews/${id}/self-assessment`, {
          expectedVersion: review.version, summary: "Most of what I set out to do landed; one objective moves to next year.", overallRating: own,
          items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: own,
            ...(item.kind === "Objective" ? { reflection: "Delivered the main milestones; the last one waits on another team." } : {}) })),
          answers: review.questions.filter((q) => q.audience === "Person").map((q, i) => ({ questionId: q.questionId, text: pickWords(SELF_WORDS, `self${i}`, person.index) })),
        });
        done.self++;
      }
      const reviewerPerson = ctx.reviewerOf(person);
      if (!reviewerPerson) continue;
      const reviewer = as(reviewerPerson.email);
      review = await reviewer.get(`/api/performance/reviews/${id}`);
      if (!review.canEditManagerAssessment) continue;
      const value = rating(ctx, person);
      await reviewer.post(`/api/performance/reviews/${id}/manager-assessment`, {
        expectedVersion: review.version, overallRating: value,
        summary: pickWords(value >= 4 ? MANAGER_SUMMARY_HIGH : MANAGER_SUMMARY_MID, "summary", person.index),
        potential: review.potentialEnabled ? POTENTIAL[hash("potential", person.index) % POTENTIAL.length] : null,
        items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: value, assessment: "Consistent across the year." })),
        answers: review.questions.filter((q) => q.audience === "Manager").map((q, i) => ({ questionId: q.questionId, text: pickWords(MANAGER_WORDS, `manager${i}`, person.index) })),
      });
      done.manager++;
    }
  };
  await Promise.all(Array.from({ length: width }, worker));
  return done;
}

// ── Conversations across the whole preset ──────────────────────────────────────────────────────────────────────────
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
      scheduleMeeting(started.upcoming);
    });
    let n = 0;
    const scheduleMeeting = (upcoming) => {
      if (!upcoming || upcoming.scheduledAt.slice(0, 10) >= ymd(today)) return;
      const at = new Date(upcoming.scheduledAt);
      const k = n++;
      const itemId = crypto.randomUUID();
      let added = false;
      t.add(new Date(at.getTime() - 20 * 3_600_000).toISOString(), `${other.name} adds to the 1:1 agenda`, async () => {
        // Performance's own job, on the real clock, may have completed this past meeting already (a long build makes that
        // likelier); the meeting then goes without its agenda line and its note.
        try {
          await as(other.email).post(`/api/performance/one-on-ones/meetings/${upcoming.id}/agenda`,
            { id: itemId, text: ["Submission plan for next month", "Training budget", "Workload this month", "Feedback from the client"][k % 4] });
          added = true;
        } catch (error) {
          if (!/WrongState/.test(error.message)) throw error;
        }
      });
      // A 1:1 lasts 30 minutes and completes itself; its notes stay open until the next one (slice 6).
      t.add(new Date(at.getTime() + 45 * 60_000).toISOString(), `${manager.name} holds the 1:1 with ${other.name}`, async () => {
        const m = `/api/performance/one-on-ones/meetings/${upcoming.id}`;
        if (added) await as(manager.email).put(`${m}/agenda/${itemId}/note`,
          { text: ["Agreed the next two submissions and who owns each.", "Talked through the estimate; the numbers come next time.", "Good month. Two blockers raised, both with owners."][k % 3], expectedRevision: 0 });
        // Every action the report took at an earlier 1:1 is done by this one (B-476: one used to stay open for a year and a half).
        const before = await as(other.email).get(`/api/performance/one-on-ones/${series.id}`);
        const open = new Map([before.upcoming, ...(before.past ?? [])].flatMap((meeting) => meeting?.actions ?? [])
          .filter((a) => !a.done && a.ownerEmployeeId === other.employeeId && a.createdInMeetingAt < upcoming.scheduledAt).map((a) => [a.id, a]));
        for (const action of open.values())
          await as(other.email).put(`/api/performance/one-on-ones/${series.id}/actions/${action.id}/done`, { done: true });
        if (k % 2 === 0) await as(manager.email).post(`/api/performance/one-on-ones/${series.id}/actions`,
          { id: crypto.randomUUID(), text: "Share the revised estimate with the client", ownerEmployeeId: other.employeeId, dueDate: ymd(addDays(at, 5)) });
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
          valueId: ctx.praiseValues[k % ctx.praiseValues.length], message: PRAISE[k % PRAISE.length],
        });
      });
    } else {
      t.add(moment(d, 16), `${giver.name} gives ${receiver.name} feedback`, async () => {
        await as(giver.email).post("/api/performance/feedback", {
          id: crypto.randomUUID(), receiverEmployeeId: receiver.employeeId, visibility: k % 5 === 1 ? "ManagerOnly" : "Shared",
          competencyId: k % 2 ? ctx.values[k % ctx.values.length] : null, message: FEEDBACK[k % FEEDBACK.length],
        });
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
