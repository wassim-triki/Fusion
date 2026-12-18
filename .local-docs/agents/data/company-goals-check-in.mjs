// The company goal owners check in today on a built `lateyear` copy, so Insights › Performance shows where each company
// goal stands (B-773). The preset checks in all year on rebuild. Usage: node company-goals-check-in.mjs
import { readFile } from "node:fs/promises";
import { as } from "./demo-presets/client.mjs";
import { COMPANY, companyCheckIn } from "./demo-presets/year.mjs";

const manifest = JSON.parse(await readFile(new URL("./demo-presets.local.json", import.meta.url), "utf8"));
const { domain, employees } = manifest.presets.lateyear;
const hr = as(`nadia.ferjani@${domain}`);
const insights = await hr.get("/api/performance/insights");
const day = (d) => Date.parse(`${d.slice(0, 10)}T12:00:00Z`);
const share = (day(insights.asOf) - day(insights.startDate)) / (day(insights.endDate) - day(insights.startDate));
for (const goal of COMPANY) {
  const found = insights.companyGoals.find((g) => g.title === goal.title);
  const owner = Object.values(employees).find((p) => p.name === goal.owner);
  if (!found || !owner) throw new Error(`No "${goal.title}" or ${goal.owner} on ${domain}`);
  const me = as(owner.email);
  const route = `/api/performance/cycles/${insights.cycleId}/objectives/${found.id}/progress`;
  await me.post(route, companyCheckIn(goal, await me.get(route), share, new Date(`${insights.asOf.slice(0, 10)}T12:00:00Z`)));
  console.log(`${goal.owner} checked in on "${goal.title}".`);
}
