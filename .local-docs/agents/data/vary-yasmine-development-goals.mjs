// Yasmine's two development goals on a planning copy, made unlike each other as the preset now seeds them (B-823).
// Usage: node vary-yasmine-development-goals.mjs planning-19
import { as } from "./demo-presets/client.mjs";

const copy = process.argv[2] ?? "planning-19";
const me = as(`yasmine.hamdi@${copy}.tms-consult.test`);
const cycle = (await me.get("/api/performance/context")).selected;
const plan = await me.get(`/api/performance/cycles/${cycle.id}/plan`);
const route = `/api/performance/cycles/${cycle.id}/people/${plan.plan.employee.id}/development`;
const changes = {
  "Lead a feature from design to release": { skill: "Technical Rigour", status: "InProgress", day: 180, actions: ["Agree the scope with Karim", "Run the design review", "Release it to a first client"] },
  "Present the new test setup at the tech talk": { title: "Run a client demo on my own", skill: "Client Communication", status: "NotStarted", day: 300, actions: ["Sit in on two demos", "Run one with Karim in the room", "Run one alone"] },
};
for (const [was, to] of Object.entries(changes)) {
  const current = await me.get(route);
  const goal = current.goals.find((g) => g.title === was);
  if (!goal) { console.log("Not there:", was); continue; }
  const targetDate = new Date(Date.parse(cycle.startDate) + to.day * 86400000).toISOString().slice(0, 10);
  const competencyId = current.competencyOptions.find((x) => x.name === to.skill)?.id;
  if (!competencyId) throw new Error(`No skill ${to.skill}: ${current.competencyOptions.map((x) => x.name)}`);
  await me.put(`${route}/goals/${goal.id}`, { title: to.title ?? was, competencyId, actions: to.actions, targetDate, status: to.status, expectedVersion: current.version });
  console.log("Changed:", to.title ?? was, targetDate);
}
