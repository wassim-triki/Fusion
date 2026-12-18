// Yasmine's BIM goal on a planning copy sits under the paperless company goal, not under Karim's team goal (B-753):
// BIM isn't about client revisions, so on stage her first goal under Karim's is the one she adds live.
// Usage: node move-yasmine-bim-to-paperless.mjs planning-16
import { as } from "./demo-presets/client.mjs";

const copy = process.argv[2] ?? "planning-16";
const me = as(`yasmine.hamdi@${copy}.tms-consult.test`);
const context = await me.get("/api/performance/context");
const cycleId = context.selected.id;
const base = `/api/performance/cycles/${cycleId}/plan`;
const { plan } = await me.get(base);
const goal = plan.objectives.find((o) => o.title === "Model every new project in BIM");
const targets = await me.get(`${base}/alignment-targets`);
const paperless = targets.find((t) => t.title === "Go paperless on every project");
if (!goal || !paperless) throw new Error("BIM goal or paperless goal not found");
await me.put(`${base}/objectives/${goal.id}`, {
  title: goal.title, description: goal.description, parentObjectiveId: paperless.id,
  startDate: goal.startDate, endDate: goal.endDate, measurement: goal.measurement, planWeight: goal.planWeight,
  expectedVersion: plan.version,
});
console.log(`Moved "${goal.title}" under "${paperless.title}" on ${copy}.`);
