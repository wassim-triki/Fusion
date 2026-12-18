// Yasmine's two development goals on a planning copy, as the preset now seeds them from day one (B-548 step 3.2).
// Usage: node add-yasmine-development-goals.mjs planning-16
import { as } from "./demo-presets/client.mjs";

const copy = process.argv[2] ?? "planning-16";
const me = as(`yasmine.hamdi@${copy}.tms-consult.test`);
const context = await me.get("/api/performance/context");
const cycle = context.selected;
const self = await me.get("/api/performance/cycles/" + cycle.id + "/plan");
const employeeId = self.plan.employee.id;
const route = `/api/performance/cycles/${cycle.id}/people/${employeeId}/development`;
const target = new Date(Date.parse(cycle.endDate) - 60 * 86400000).toISOString().slice(0, 10);
for (const title of ["Lead a client submission end to end", "Present the new calculation templates at the technical review"]) {
  const current = await me.get(route);
  if ((current.goals ?? []).some((g) => g.title === title)) continue;
  await me.post(`${route}/goals`, { title, competencyId: null, actions: ["Agree the scope with my manager"], targetDate: target, status: "NotStarted", expectedVersion: current.version });
  console.log("Added:", title);
}
