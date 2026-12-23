// What Yasmine and Karim agreed in their 1:1, so the AI's ideas for her plan offer her third goal (B-756, 3.3).
// New copies carry it already (year.mjs); this adds what an older one misses.
// Usage: node hint-yasmine-third-goal.mjs planning-20 [tries]   (tries: ask for the ideas that many times and print them)
import { as } from "./demo-presets/client.mjs";

const copy = process.argv[2] ?? "planning-20";
const mail = (who) => `${who}@${copy}.tms-consult.test`;
const me = as(mail("yasmine.hamdi"));
const text = "Launch the new website";
const how = "The new website in three steps: Agree on the design, Build it, Go live";
const cycle = (await me.get("/api/performance/context")).selected;
const plan = (await me.get(`/api/performance/cycles/${cycle.id}/plan`)).plan;
const id = (await me.get("/api/performance/one-on-ones")).withManager?.seriesId;
if (!id) throw new Error("No 1:1 with Karim");
const detail = await me.get(`/api/performance/one-on-ones/${id}`);
if (JSON.stringify(detail).includes(text)) console.log("Already there");
else {
  await me.post(`/api/performance/one-on-ones/meetings/${detail.upcoming.id}/agenda`, { id: crypto.randomUUID(), text: "Our website looks old and few people contact us from it" });
  await me.post(`/api/performance/one-on-ones/${id}/actions`, { id: crypto.randomUUID(), text, ownerEmployeeId: plan.employee.id, dueDate: null });
  console.log("Added to the 1:1 on", detail.upcoming.scheduledAt);
}
if (!JSON.stringify(detail).includes(how)) {
  await me.post(`/api/performance/one-on-ones/meetings/${detail.upcoming.id}/agenda`, { id: crypto.randomUUID(), text: how });
  console.log("Added the steps");
}
for (let i = 0; i < Number(process.argv[3] ?? 0); i++) {
  const t = Date.now();
  const ideas = await me.post("/api/performance/cycles/" + cycle.id + "/objective-coach/starters", {});
  console.log(`\nTry ${i + 1}, ${((Date.now() - t) / 1000).toFixed(1)}s`);
  for (const x of ideas.filter((y) => /website/.test(y.parentTitle ?? ""))) console.log(" ", x.title, JSON.stringify(x.measure?.milestones ?? x.measure));
}
