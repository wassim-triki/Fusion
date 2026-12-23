// The finished 1:1 tasks of copies built 2026-12-22 all said the same thing: each takes the text its place in the year
// has in year.mjs (B-833). The open task and tasks added by hand stay. Safe to run again.
// Usage: node vary-one-on-one-tasks.mjs <copy> [--dry]
import { as } from "./demo-presets/client.mjs";
import { COMPANY, P } from "./demo-presets/company-data.mjs";
import { agreedTask } from "./demo-presets/year.mjs";

const [copy, dry] = [process.argv[2], process.argv.includes("--dry")];
if (!copy || copy.startsWith("--")) throw new Error("Say which copy, e.g. midyear-30.");
const REPEATED = ["Ask marketing for the website texts", "Share the revised estimate with the client"];
const nameOf = (index) => { const p = COMPANY.people.find((x) => x.index === index); return `${p.first} ${p.last}`; };
const mail = (index) => `${nameOf(index).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ /g, ".")}@${copy}.tms-consult.test`;

for (const [managerIndex, otherIndex] of [[P.MANAGER, P.EMPLOYEE], [P.DIRECTOR, P.MANAGER], [P.DIRECTOR, P.GENEROUS]]) {
  const me = as(mail(managerIndex));
  const row = (await me.get("/api/performance/one-on-ones")).reports.find((r) => r.with.displayName === nameOf(otherIndex));
  if (!row) throw new Error(`${nameOf(managerIndex)} has no 1:1s with ${nameOf(otherIndex)}.`);
  const path = `/api/performance/one-on-ones/${row.seriesId}`;
  const detail = await me.get(path);
  const actions = [...new Map([detail.upcoming, ...detail.past].flatMap((m) => m?.actions ?? []).map((a) => [a.id, a])).values()]
    .sort((a, b) => a.createdInMeetingAt.localeCompare(b.createdInMeetingAt));
  // Only what the build repeated, in the order it was agreed.
  const same = actions.filter((a) => REPEATED.includes(a.text));
  if (same.filter((a) => a.done).length < 2) { console.log(`${nameOf(otherIndex)}: already varied`); continue; }
  for (const [n, action] of same.entries()) {
    const text = agreedTask(otherIndex, n);
    if (!action.done || text === action.text) { console.log(`${nameOf(otherIndex)} ${action.createdInMeetingAt.slice(0, 10)} kept: ${action.text}`); continue; }
    if (!dry) await me.put(`${path}/actions/${action.id}`, { text, ownerEmployeeId: action.ownerEmployeeId, dueDate: action.dueDate });
    console.log(`${nameOf(otherIndex)} ${action.createdInMeetingAt.slice(0, 10)} ${text}`);
  }
}
