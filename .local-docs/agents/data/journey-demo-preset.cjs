// The demo preset journey (B-095, demo-seed-verification "Preset journey verification"): read-only checks, through
// :3000/api as the preset's personas, that a preset reached its intended state; plus the demo clock's refusals.
//   node .local-docs/agents/data/journey-demo-preset.cjs <fresh|planning|midyear|lateyear>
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

/** The year runs on the dates Fusion proposed (B-688), as the build recorded them. */
async function onProposedDates() {
  const plan = cycle("current").plan;
  const current = await get("admin", base("current"));
  const deadline = String(current.cycle.planningDeadline).slice(0, 10);
  check("The year runs from its proposed start to its proposed end, planning closing on the proposed day",
    String(current.cycle.startDate).slice(0, 10) === plan.startDate && String(current.cycle.endDate).slice(0, 10) === plan.endDate && deadline === plan.planningEndsOn,
    `${current.cycle.startDate} to ${current.cycle.endDate}, planning ${deadline}`);
  return current;
}

async function bell() {
  const page = await get("manager", "/api/performance/notifications");
  const cutoff = daysAgo(7).toISOString();
  const staleUnread = page.items.filter((n) => !n.readAt && n.occurredAt < cutoff);
  check("The manager's bell has only last week's notifications unread", staleUnread.length === 0, `${page.unreadCount} unread, ${staleUnread.length} older`);
}

async function ratingLevels() {
  const scale = await get("admin", "/api/performance/settings/rating-scale");
  // On `fresh` Nadia adds Outstanding herself, on stage (B-756).
  const [levels, top] = key === "fresh" ? [5, "Exceptional"] : [6, "Outstanding"];
  check(`The rating scale has ${levels} levels, ${top} on top`, scale.levels.length === levels && scale.levels.at(-1).label === top, scale.levels.map((l) => l.label).join(", "));
}

async function welcomeDone() {
  const guidance = await get("employee", "/api/identity/guidance");
  check("The employee's welcome on Home is finished", guidance.tours?.["core.welcome"]?.state === "finished", guidance.tours?.["core.welcome"]?.state ?? "not started");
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
    await ratingLevels();
  },

  async planning() {
    const current = await onProposedDates();
    check("This year is Active in Planning", current.cycle.state === "Active" && current.phase === "Planning", `${current.cycle.state} ${current.phase}`);
    const states = Object.fromEntries(await Promise.all(["employee", "peerA", "peerB", "peerC"].map(async (n) => [n, await myPlan(n)])));
    check("The employee's plan is a two-goal draft", states.employee?.state === "Draft" && states.employee?.objectives?.length === 2, `${states.employee?.state}, ${states.employee?.objectives?.length} goals`);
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
    check(`${notStarted.name} hasn't started a plan`, !none?.hasPlan, none?.hasPlan ? none.plan.state : "no plan");
    const work = await get("manager", "/api/performance/work");
    check("The manager has plans to approve", work.some((w) => /plan/i.test(w.kind)), work.map((w) => w.kind).join(", "));
    await welcomeDone();
    await bell();
  },

  async midyear() {
    const current = await onProposedDates();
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
    check("The manager meets their whole team", running >= 14, `${running}`);
    await welcomeDone();
    await bell();
  },

  async lateyear() {
    const current = await onProposedDates();
    check("This year is Active in Execution, reviews not open yet", current.cycle.state === "Active" && current.phase === "Execution", `${current.cycle.state} ${current.phase}`);
    const round = await get("admin", `/api/performance/review-rounds/${cycle("current").roundId}`);
    check("The Year-end round is drafted, opening on the year's proposed day", round.state === "Draft" && String(round.opensOn).slice(0, 10) === cycle("current").plan.reviewOpensOn,
      `${round.state}, opens ${round.opensOn}`);
    check("The round opens after today, so HR opens it live", String(round.opensOn).slice(0, 10) > runDay.toISOString().slice(0, 10), String(round.opensOn).slice(0, 10));
    check("The round asks the manager about site safety", (round.questions ?? []).some((q) => q.text === "How did they keep their sites safe?"), `${round.questions?.length} questions`);
    check("The round asks the person about site safety", (round.questions ?? []).some((q) => q.text === "How did you keep your sites safe?"), `${round.questions?.length} questions`);
    await ratingLevels();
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
