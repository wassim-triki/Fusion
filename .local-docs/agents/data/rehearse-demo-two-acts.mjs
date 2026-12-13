// B-395: rehearses the demo in two acts through the product API, as the presenters would act, on today's real clock.
//   Act 1, `planning`: the manager approves the employee's plan, HR closes planning.
//   Act 2, `lateyear`: the HR side of the round (questions, competencies, scale), HR opens the round, the employee and the manager
//   write from real drafts, the meanwhile has most of the company write theirs, calibration with real flags, release,
//   the employee's results, next year set up and launched.
//   node .local-docs/agents/data/rehearse-demo-two-acts.mjs [1|2] [--screens]   (both acts by default; --screens takes act
//   2's key moments into plans/B-395-screens/ as they happen, through the shell with Performance's app running)
// It spends both tenants: rebuild them before the real demo (`demo-preset.mjs reset planning`, `reset lateyear`). Each
// move prints what the Year says after it; the first refusal stops the run with the API's own error.
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { as } from "./demo-presets/client.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(await fs.readFile(path.join(here, "demo-presets.local.json"), "utf8"));
const only = process.argv.slice(2).find((a) => a === "1" || a === "2");
const screens = process.argv.includes("--screens") ? createRequire(import.meta.url)("./screens-b395-demo.cjs") : null;
/** A screen of the moment, when asked for; a failed screen is said, never stops the rehearsal. */
async function shot(email, address, file, prepare) {
  if (!screens) return;
  try { console.log(`   📷 ${await screens.shoot(email, address, file, prepare)}`); }
  catch (error) { console.log(`   📷 ${file} not taken: ${String(error.message).split("\n")[0]}`); }
}

let step = 0;
async function act(label, run) {
  step++;
  try {
    const said = await run();
    console.log(`✓ ${String(step).padStart(2)} ${label}${said ? ` — ${said}` : ""}`);
  } catch (error) {
    console.log(`✗ ${String(step).padStart(2)} ${label}\n     ${error.message}`);
    process.exit(1);
  }
}

function tenant(key) {
  const preset = manifest.presets[key];
  if (!preset) throw new Error(`The ${key} preset isn't built: node .local-docs/agents/data/demo-preset.mjs build ${key}`);
  const persona = (role) => as(preset.personas.find((p) => p.role === role).email);
  const hr = persona("admin");
  const base = `/api/performance/cycles/${preset.cycles.current.id}`;
  const year = (who = hr) => who.get(`${base}/year`);
  const describe = (y) => `${y.name} at ${y.phase}${y.nextMove ? `; next ${y.nextMove.to} (${y.nextMove.canMove ? `${y.nextMove.affected} affected` : `blocked: ${y.nextMove.blocker}`})` : ""}`;
  async function moveOn(to) {
    const before = await year();
    if (before.nextMove?.to !== to) throw new Error(`the Year offers ${before.nextMove?.to ?? "nothing"}, not ${to} (${describe(before)})`);
    if (!before.nextMove.canMove) throw new Error(`the move to ${to} is blocked: ${before.nextMove.blocker}`);
    const after = await hr.post(`${base}/move-on`, { to, expectedVersion: before.version });
    if (after.phase !== to) throw new Error(`moved, but the Year reads ${after.phase}`);
    return describe(after);
  }
  return { preset, hr, manager: persona("manager"), employee: persona("employee"), base, year, describe, moveOn, cycleId: preset.cycles.current.id };
}

/** A real draft (the AI over the person's year) for the summary; its sentences joined, or null when it abstains. */
async function draft(who, reviewId) {
  const answer = await who.post(`/api/performance/reviews/${reviewId}/draft`, { kind: "Summary" });
  return answer.outcome === "Drafted" ? answer.sentences.map((s) => s.text).join(" ") : null;
}

// ── Act 1: planning ──────────────────────────────────────────────────────────────────────────────────────────────────
if (!only || only === "1") {
  const t = tenant("planning");
  console.log(`Act 1 · ${t.preset.name} (${t.preset.domain}, built ${t.preset.runDate})\n`);
  await act("HR opens the Year", async () => t.describe(await t.year()));
  await act("The manager approves the employee's plan from Home", async () => {
    const id = (await t.employee.get(`${t.base}/plan`)).plan.id;
    const plan = await t.manager.get(`${t.base}/plans/${id}`);
    if (plan.state !== "Submitted") throw new Error(`the employee's plan is ${plan.state}, not Submitted`);
    return (await t.manager.post(`${t.base}/plans/${id}/approve`, { expectedVersion: plan.version })).state;
  });
  await act("HR closes planning", () => t.moveOn("Execution"));
  console.log("");
}

// ── Act 2: the year's end ────────────────────────────────────────────────────────────────────────────────────────────
if (!only || only === "2") {
  const t = tenant("lateyear");
  const { lateyearContext } = await import("./meanwhile-lateyear.mjs");
  const { writeReviewsNow } = await import("./demo-presets/year.mjs");
  console.log(`Act 2 · ${t.preset.name} (${t.preset.domain}, built ${t.preset.runDate})\n`);
  const roundId = t.preset.cycles.current.roundId;
  const email = (role) => t.preset.personas.find((p) => p.role === role).email;
  await act("HR opens the Year", async () => t.describe(await t.year()));
  await shot(email("admin"), "/performance", "1-year-drafted.png");
  await act("The HR side: the round's questions, competencies and scale", async () => {
    const round = await t.hr.get(`/api/performance/review-rounds/${roundId}`);
    const competencies = (await t.hr.get("/api/performance/settings/competencies")).filter((c) => c.state === "Active");
    const scale = await t.hr.get("/api/performance/settings/rating-scale").catch(() => null);
    await shot(email("admin"), `/performance/reviews/rounds/${roundId}`, "2-round-hr-side.png");
    await shot(email("admin"), "/performance/settings/competencies", "3-competencies.png");
    return `${round.questions?.length ?? round.questionIds?.length ?? "?"} questions, ${competencies.length} competencies, ${scale?.levels?.length ?? scale?.length ?? "?"}-point scale, opens ${round.opensOn}`;
  });
  await act("HR opens the Year-end review today", () => t.moveOn("Review"));
  await shot(email("admin"), "/performance", "4-year-at-review.png");
  {
    const id = (await t.employee.get(`/api/performance/reviews/workspace?cycle=${t.cycleId}`)).own?.reviewId;
    if (id) await shot(email("employee"), `/performance/reviews/${id}`, "5-employee-draft.png", async (page) => {
      await page.getByRole("button", { name: /Draft from my year/i }).first().click({ timeout: 20_000 });
      await page.waitForTimeout(12_000);
    });
  }

  let employeesReview;
  await act("The employee writes their self-review from its draft", async () => {
    employeesReview = (await t.employee.get(`/api/performance/reviews/workspace?cycle=${t.cycleId}`)).own?.reviewId;
    if (!employeesReview) throw new Error("the employee has no review in the round");
    const review = await t.employee.get(`/api/performance/reviews/${employeesReview}`);
    if (!review.canEditSelfAssessment) throw new Error("the self-review isn't open to her");
    const words = await draft(t.employee, employeesReview);
    await t.employee.post(`/api/performance/reviews/${employeesReview}/self-assessment`, {
      expectedVersion: review.version, summary: words ?? "The release work landed; the regression suite moves to next year.", overallRating: 4,
      items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: 4,
        ...(item.kind === "Objective" ? { reflection: "Delivered the main milestones." } : {}) })),
      answers: review.questions.filter((q) => q.audience === "Person").map((q) => ({ questionId: q.questionId, text: "Taking a release from plan to production." })),
    });
    return words ? `drafted: “${words.slice(0, 90)}…”` : "the draft abstained; written by hand";
  });
  await act("The manager writes the employee's review from its draft", async () => {
    const review = await t.manager.get(`/api/performance/reviews/${employeesReview}`);
    if (!review.canEditManagerAssessment) throw new Error("the manager's review isn't open to the manager");
    const words = await draft(t.manager, employeesReview);
    await t.manager.post(`/api/performance/reviews/${employeesReview}/manager-assessment`, {
      expectedVersion: review.version, overallRating: 4, summary: words ?? "A strong year: delivered what mattered and lifted the team.",
      potential: review.potentialEnabled ? "High" : null,
      items: review.items.map((item) => ({ kind: item.kind, itemId: item.itemId, rating: 4, assessment: "Consistent across the year." })),
      answers: review.questions.filter((q) => q.audience === "Manager").map((q) => ({ questionId: q.questionId, text: "Keep owning releases end to end." })),
    });
    return words ? `drafted: “${words.slice(0, 90)}…”` : "the draft abstained; written by hand";
  });
  await act("Meanwhile, most of the company writes theirs", async () => {
    const done = await writeReviewsNow(lateyearContext(), t.cycleId, 0.8);
    return `${done.self} self-reviews, ${done.manager} manager reviews; ${done.skipped} still writing`;
  });
  await shot(email("admin"), `/performance/reviews/rounds/${roundId}/calibration`, "6-calibration.png");
  await act("HR looks at calibration", async () => {
    const calibration = `/api/performance/review-rounds/${roundId}/calibration`;
    const { flagged } = await t.hr.get(calibration);
    let changed = 0;
    for (const card of flagged.filter((c) => !c.decision)) {
      const generous = card.rating >= 5; // six levels since B-695: the generous 5s and 6s
      await t.hr.put(`${calibration}/subjects/${card.reviewId}/decision`, generous
        ? { rating: 4, reason: "Strong delivery, but the year's main goal is behind; 4 reflects it.", expectedVersion: card.version }
        : { rating: card.rating, reason: null, expectedVersion: card.version });
      if (generous) changed++;
    }
    return `${flagged.length} flagged, ${changed} brought to 4 with a reason`;
  });
  await act("HR releases the results", async () => {
    const release = (await t.year()).nextMove?.release;
    const said = await t.moveOn("ResultsOut");
    return `${said}${release ? `; ${release.asRated} as rated, ${release.toLookAt} left to look at, ${release.stillWriting} still being written` : ""}`;
  });
  await shot(email("admin"), "/performance", "7-results-out.png");
  await shot(email("employee"), `/performance/reviews/${employeesReview}`, "8-employee-letter.png");
  await act("The employee reads and acknowledges their results", async () => {
    const review = await t.employee.get(`/api/performance/reviews/${employeesReview}`);
    await t.employee.post(`/api/performance/reviews/${employeesReview}/acknowledge`, { comment: "Thanks. Agreed on the focus for next year." });
    return `rated ${review.finalRating ?? review.managerAssessment?.overallRating ?? "?"}`;
  });

  let next;
  await act("HR sets up next year", async () => {
    let setup = await t.hr.get("/api/performance/cycles/setup");
    if (!setup.draftId) {
      const y = setup.year;
      await t.hr.post("/api/performance/cycles", {
        name: y.name, startDate: y.startDate, endDate: y.endDate, planningDeadline: y.planningEndsOn,
        plan: { reviewOpensOn: y.reviewOpensOn, resultsOutOn: y.resultsOutOn, midYearCheckInOn: y.midYearCheckInOn, selfReviewsDueOn: y.selfReviewsDueOn,
          calibrationOn: y.calibrationOn, joinersJoin: y.joinersJoin, droppedCompanyGoalIds: y.droppedCompanyGoalIds },
      });
      setup = await t.hr.get("/api/performance/cycles/setup");
    }
    if (setup.launchBlocker) throw new Error(`launch blocked: ${setup.launchBlocker}`);
    next = setup;
    return `${setup.year.name} from ${setup.year.startDate}, ${setup.peopleCount} people, ${setup.unfinishedGoals} unfinished goals to carry`;
  });
  await act("HR launches it", async () => {
    const launched = await t.hr.post(`/api/performance/cycles/${next.draftId}/launch`, { expectedVersion: next.draftVersion });
    if (!launched.endedCycleId) throw new Error("launched, but the year before didn't end");
    const now = await t.hr.get(`/api/performance/cycles/${launched.cycleId}/year`);
    return `${launched.people} people, ${launched.carriedGoals} goals carried; ${t.describe(now)}`;
  });
  await shot(email("admin"), "/performance", "9-next-year.png");
}
await screens?.close();

console.log("\nRehearsed. Rebuild before the demo: demo-preset.mjs reset planning, reset lateyear");
