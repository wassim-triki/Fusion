// The demo preset journey (B-095, demo-seed-verification "Preset journey verification"): read-only checks, through
// :3000/api as the preset's personas, that a preset reached its intended state; plus the demo clock's refusals.
//   node .local-docs/agents/data/journey-demo-preset.cjs <fresh|planning|midyear|yearend|nextcycle>
// Reads demo-presets.local.json. Exits non-zero on any failed check.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { BASE, call, login } = require(path.join(__dirname, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));

const key = process.argv[2];
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "demo-presets.local.json"), "utf8"));
const preset = manifest.presets[key];
if (!preset) { console.error(`No built preset "${key}" in the manifest; build it first.`); process.exit(2); }

let passed = 0, failed = 0;
const check = (label, ok, detail = "") => {
  ok ? passed++ : failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
};
const hash = (...parts) => crypto.createHash("md5").update(parts.join(":")).digest().readUInt32BE(0);
const persona = (role) => preset.personas.find((p) => p.role === role);
const email = (role) => persona(role).email;
const tokens = {};
const as = async (name) => (tokens[name] ??= await login(email(name)));
const get = async (name, route) => {
  const r = await call("GET", route, null, await as(name));
  if (r.status >= 400) throw new Error(`GET ${route} as ${name}: ${r.status} ${JSON.stringify(r.json).slice(0, 300)}`);
  return r.json?.data ?? r.json;
};
const runDay = new Date(`${preset.runDate}T00:00:00Z`);
const daysAgo = (n) => new Date(runDay.getTime() - n * 86_400_000);
const cycle = (k) => preset.cycles[k];
const base = (k) => `/api/performance/cycles/${cycle(k).id}`;

async function lastYear() {
  const last = await get("admin", base("last"));
  check("Last year's cycle is closed", last.cycle.state === "Closed", last.cycle.state);
  const own = (await get("employee", `/api/performance/reviews/workspace?cycle=${cycle("last").id}`)).own;
  const review = own && await get("employee", `/api/performance/reviews/${own.reviewId}`);
  check("The employee sees last year's released result (Strong) and when they acknowledged it",
    review?.finalRating === 4 && Boolean(review?.acknowledgement?.at), `${review?.finalRating} ${review?.acknowledgement?.at ?? "not acknowledged"}`);
}

async function bell() {
  const page = await get("manager", "/api/performance/notifications");
  const cutoff = daysAgo(7).toISOString();
  const staleUnread = page.items.filter((n) => !n.readAt && n.occurredAt < cutoff);
  check("The manager's bell has only last week's notifications unread", staleUnread.length === 0, `${page.unreadCount} unread, ${staleUnread.length} older`);
}

async function myPlan(name, k = "current") {
  return (await get(name, `${base(k)}/plan`))?.plan ?? null;
}

const CHECKS = {
  async fresh() {
    const context = await get("admin", "/api/performance/context");
    check("No cycle exists yet", context.cycles.length === 0, `${context.cycles.length}`);
    check("HR may set up the first year", context.capabilities.administers === true);
    const setup = await get("admin", "/api/performance/cycles/setup");
    check("The first year's setup is offered from today, with no draft yet", setup.draftId === null && Boolean(setup.year?.startDate), setup.year?.startDate);
  },

  async planning() {
    await lastYear();
    const current = await get("admin", base("current"));
    check("This year is Active in Planning", current.cycle.state === "Active" && current.phase === "Planning", `${current.cycle.state} ${current.phase}`);
    const states = Object.fromEntries(await Promise.all(["employee", "peerA", "peerB", "peerC"].map(async (n) => [n, await myPlan(n)])));
    check("The employee's plan is submitted", states.employee?.state === "Submitted", states.employee?.state);
    check("peer A's plan is in Draft", states.peerA?.state === "Draft", states.peerA?.state);
    check("peer B's plan was returned with a change request", states.peerB?.state === "Draft" && (states.peerB?.readiness?.openChangeRequests ?? 0) > 0,
      `${states.peerB?.state}, ${states.peerB?.readiness?.openChangeRequests} open`);
    check("peer C's plan is approved", states.peerC?.state === "Approved", states.peerC?.state);
    const notStarted = Object.values(preset.employees).find((p) => {
      const index = Number(Object.keys(preset.employees).find((k) => preset.employees[k] === p).split("-").pop());
      return index > 27 && hash("late", index) % 10 === 0;
    });
    const token = await login(notStarted.email);
    const none = (await call("GET", `${base("current")}/plan`, null, token)).json?.data;
    // Launching the year carries last year's unfinished goals into their owner's draft (D-57): that isn't a start.
    const untouched = !none?.hasPlan || (none.plan.state === "Draft" && none.plan.objectives.every((o) => o.carriedFrom));
    check(`${notStarted.name} hasn't started a plan (at most last year's carried goals)`, untouched, none?.hasPlan ? `${none.plan.state}, ${none.plan.objectives.length} carried` : "no plan");
    const work = await get("manager", "/api/performance/work");
    check("The manager has the employee's plan to approve", work.some((w) => /plan/i.test(w.kind) && w.title.includes(persona("employee").name.split(" ")[0])), work.map((w) => w.kind).join(", "));
    await bell();
  },

  async midyear() {
    await lastYear();
    const current = await get("admin", base("current"));
    check("This year is Active in Execution", current.cycle.state === "Active" && current.phase === "Execution", `${current.cycle.state} ${current.phase}`);
    const plan = await myPlan("employee");
    check("The employee's plan is approved", plan?.state === "Approved", plan?.state);
    const history = await get("employee", `${base("current")}/objectives/${plan.objectives[0].id}/progress/history`);
    const entries = history.items ?? history.entries ?? history;
    check("The employee's first objective has monthly check-ins since planning closed", entries.length >= 4, `${entries.length}`);
    const progress = await get("employee", `${base("current")}/objectives/${plan.objectives[0].id}/progress`);
    check("The employee's first objective is at risk", progress.status === "AtRisk" || progress.currentStatus === "AtRisk", progress.status ?? progress.currentStatus);
    const requests = await get("manager", `${base("current")}/plans/${plan.id}/update-requests`);
    check("The manager's update request to the employee is open", (requests.items ?? requests).some((r) => r.state === "Open"), (requests.items ?? requests).map((r) => r.state).join(","));
    const series = await get("manager", "/api/performance/one-on-ones");
    const running = series.reports.filter((r) => !r.ended).length + (series.withManager && !series.withManager.ended ? 1 : 0);
    check("The manager has 1:1 series running", running >= 2, `${running}`);
    await bell();
  },

  async yearend() {
    await lastYear();
    const round = await get("admin", `/api/performance/review-rounds/${cycle("current").roundId}`);
    const self = round.progress.stages.find((s) => /self/i.test(s.stage));
    const share = self.done / self.total;
    check("About 81% of self-assessments are in", share > 0.72 && share < 0.9, `${self.done}/${self.total}`);
    const manager = round.progress.stages.find((s) => /manager/i.test(s.stage));
    check("Managers wrote every review whose self-assessment is in", manager.done === self.done, `${manager.done} manager, ${self.done} self`);
    const own = (await get("employee", `/api/performance/reviews/workspace?cycle=${cycle("current").id}`)).own;
    const forMariam = await get("manager", `/api/performance/reviews/${own.reviewId}`);
    check("The employee's self-assessment isn't in", !forMariam.selfAssessment?.submittedAt);
    const answered = (forMariam.peers?.people ?? []).filter((p) => p.state === "Answered").length;
    check("Three peers answered about the employee", answered === 3, `${answered}`);
    const ratings = async (name) => {
      const rows = (await get(name, `/api/performance/reviews/workspace?cycle=${cycle("current").id}`)).toWrite ?? [];
      const values = [];
      for (const row of rows) {
        const review = await get(name, `/api/performance/reviews/${row.reviewId}`);
        if (review.managerAssessment?.submittedAt) values.push(review.managerAssessment.overallRating);
      }
      return values;
    };
    const avg = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    const [generousRatings, managerRatings] = [await ratings("generous"), await ratings("manager")];
    check("The generous manager rates above the manager", avg(generousRatings) > avg(managerRatings) + 0.4, `the generous manager ${avg(generousRatings).toFixed(2)}, the manager ${avg(managerRatings).toFixed(2)}`);
    check("One of the manager's ratings is a 5", managerRatings.includes(5), managerRatings.join(","));
    const next = await get("admin", base("next"));
    check("Next year's cycle waits in Draft", next.cycle.state === "Draft", next.cycle.state);
    await bell();
  },

  async nextcycle() {
    await lastYear();
    const current = await get("admin", base("current"));
    // Nobody closes a year (D-57): it ended on its date with results out, and ends for good when the next one launches.
    check("This year has ended with its results out", current.cycle.state === "Active" && current.phase === "ResultsOut", `${current.cycle.state} ${current.phase}`);
    const own = (await get("employee", `/api/performance/reviews/workspace?cycle=${cycle("current").id}`)).own;
    const review = await get("employee", `/api/performance/reviews/${own.reviewId}`);
    check("The employee sees this year's released result", review.finalRating != null && Boolean(review.finalizedAt), `${review.finalRating}`);
    const setup = await get("admin", "/api/performance/cycles/setup");
    check("Next year is set up and can launch now", setup.draftId === cycle("next").id && setup.launchBlocker === null,
      `${setup.year.name} blocker=${setup.launchBlocker}`);
    await bell();
  },
};

(async () => {
  for (const persona of preset.personas) {
    const ok = await login(persona.email).then(() => true, () => false);
    check(`${persona.name} signs in`, ok, persona.email);
  }
  await CHECKS[key]();
  // The demo clock's guards: refused, never written.
  const token = await as("admin");
  for (const [label, value] of [["a future instant", new Date(Date.now() + 86_400_000).toISOString()], ["a malformed value", "last-year"]]) {
    const r = await fetch(`${BASE}/api/performance/work`, { headers: { Authorization: `Bearer ${token}`, "X-Demo-Clock": value } });
    const code = (await r.json().catch(() => null))?.details?.code;
    check(`The demo clock refuses ${label}`, r.status === 400 && code === "demo_clock_invalid", `${r.status} ${code}`);
  }
  console.log(`\n${key}: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
