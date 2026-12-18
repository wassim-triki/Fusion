// B-775: gives the built `lateyear` copy a past for Reports, through the product. Nadia Ferjani, the administrator,
// imports 115 former employees with their first and last days (reports-history-formers.json, the seeded list the
// Reports drawing was made from; every last day before 2 Feb 2026, so FY2027's people are untouched), opens 7 roles
// under their managers, and saves 3 reports (one shared with Managers, one with HR, one hers).
// Safe to re-run: former employees match by number and are left out, roles and saved reports already there get these details again.
//   node .local-docs/agents/data/reports-history.mjs [--dry]   (--dry reads the import, prints it, discards it)
import { readFile } from "node:fs/promises";
import { BASE, as, sleep } from "./demo-presets/client.mjs";

const dry = process.argv.includes("--dry");
const manifest = JSON.parse(await readFile(new URL("./demo-presets.local.json", import.meta.url), "utf8"));
const { domain, employees } = manifest.presets.lateyear;
const person = (name) => Object.values(employees).find((p) => p.name === name) ?? fail(`No ${name} on ${domain}`);
const hr = as(`nadia.ferjani@${domain}`);
const token = await hr.auth();
const today = new Date().toISOString().slice(0, 10);

function fail(message) { throw new Error(message); }
async function versioned(method, route, version, body = {}) {
  const response = await fetch(`${BASE}${route}`, {
    method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "If-Match": `"${version}"` }, body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  if (response.status >= 400) fail(`${route}: ${response.status} ${JSON.stringify(json).slice(0, 400)}`);
  return json.data;
}

// 1. Former employees, as an HR file of leavers.
const formers = JSON.parse(await readFile(new URL("./reports-history-formers.json", import.meta.url), "utf8"));
const cell = (value) => (/[",]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
const csv = ["Employee number,Full name,Job title,Unit,Location,Start date,Last day",
  ...formers.map((f) => [f.number, f.name, f.job, f.unit, f.place, f.start, f.lastDay].map(cell).join(","))].join("\n");
const form = new FormData();
form.append("files", new Blob([csv], { type: "text/csv" }), "Leavers since 2019.csv");
const started = await fetch(`${BASE}/api/corehr/imports`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
const startedJson = await started.json().catch(() => null);
if (started.status >= 400) fail(`upload: ${started.status} ${JSON.stringify(startedJson).slice(0, 600)}`);
let session = startedJson.data;
console.log(`facts: ${session.facts.map((f) => `${f.kind}${f.count != null ? ` ${f.count}` : ""}`).join(", ")}`);
console.log(`left out: ${session.leftOut.map((l) => `${l.kind}${l.count != null ? ` (${l.count})` : ""}`).join(", ") || "nothing"}`);
for (const c of session.checks.filter((c) => !c.answer)) console.log(`  open: ${c.kind}${c.personName ? ` · ${c.personName}` : ""}${c.value ? ` · ${c.value}` : ""}`);
const already = session.leftOut.find((l) => l.kind === "already")?.count ?? 0;
if (dry || already === formers.length) {
  await versioned("POST", `/api/corehr/imports/${session.id}/discard`, session.version);
  console.log(dry ? "dry run: discarded" : "former employees already in: import discarded");
} else {
  if (session.openCount > 0) session = await versioned("POST", `/api/corehr/imports/${session.id}/leans`, session.version);
  if (!session.canBringIn) fail(`still asking: ${session.checks.filter((c) => !c.answer).map((c) => c.kind).join(", ")}`);
  session = await versioned("POST", `/api/corehr/imports/${session.id}/bring-in`, session.version, { fingerprint: session.fingerprint });
  for (let i = 0; session.status !== "BroughtIn"; i++) {
    if (session.status === "Open" || i > 300) fail(`bring-in: ${session.lastFailure ?? session.status}`);
    await sleep(1000);
    session = await hr.get(`/api/corehr/imports/${session.id}`);
  }
  console.log(`brought in: ${JSON.stringify(session.result)}`);
}
if (dry) process.exit(0);

// 2. Seven open roles under their managers, each in the team where that job already works.
const ROLES = [
  ["Site Engineer", "Sfax", "Fatma Dhieb", "2027-01-11"], ["Roads Engineer", "Sfax", "Fatma Dhieb", "2027-02-01"],
  ["Site Supervisor", "Sfax", "Hamza Ben Youssef", "2027-01-18"], ["Structural Engineer", "Tunis", "Meriem Ayadi", "2027-03-01"],
  ["Works Inspector", "Sousse", "Anis Bargaoui", "2027-02-15"], ["Electrical Engineer", "Tunis", "Karim Belhadj", "2027-02-01"],
  ["HR Officer", "Tunis", "Rym Bouslama", "2027-01-25"],
];
const jobs = await hr.get("/api/corehr/catalog/jobs");
const placeList = await hr.get("/api/corehr/catalog/places");
const places = placeList.items ?? placeList;
const chart = await hr.get("/api/corehr/org-chart");
const teamOf = (title) => {
  const counts = new Map();
  for (const p of chart.people) if (p.jobTitle === title && p.unit) counts.set(p.unit.id, (counts.get(p.unit.id) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
};
const answers = await hr.get("/api/corehr/reports/answers");
const open = answers.openRoles?.roles ?? [];
for (const [title, placeName, managerName, from] of ROLES) {
  const job = jobs.find((j) => !j.isRetired && (j.title ?? j.name) === title) ?? fail(`No ${title} job in the catalog.`);
  const place = places.find((p) => p.name === placeName) ?? fail(`No ${placeName} place.`);
  const manager = (await as(person(managerName).email).get("/api/corehr/workforce/me")).employee;
  const request = {
    jobId: job.id, managerKey: `E-${manager.employeeId.replaceAll("-", "").toUpperCase()}`, orgUnitId: teamOf(title) ?? manager.orgUnit.orgUnitId,
    targetStartDate: from, placeId: place.id, status: "Open",
  };
  const there = open.find((r) => r.job === title && r.managerName === managerName);
  if (there) await hr.put(`/api/corehr/org-chart/open-roles/${there.id}`, request);
  else await hr.post("/api/corehr/org-chart/open-roles", request);
  console.log(`${there ? "Kept" : "Opened"} ${title} under ${managerName} in ${placeName}.`);
}

// 3. Three saved reports.
const roles = await hr.get("/api/corehr/reports/roles");
const role = (name) => roles.find((r) => r.name === name)?.id ?? fail(`No ${name} role (have ${roles.map((r) => r.name).join(", ")}).`);
const REPORTS = [
  { name: "Who left in 2025", share: ["Managers"], definition: { measure: "joiners-leavers", groupBy: "division", mode: "range", from: "2025-01-01", to: "2025-12-31", interval: "year",
    filters: [], fields: ["name", "event", "on", "job", "division", "tenure"] } },
  { name: "Sfax today", share: ["HR"], definition: { measure: "headcount", groupBy: "unit", mode: "date", from: today, to: today, interval: "year",
    filters: [{ field: "place", values: ["Sfax"] }], fields: ["name", "unit", "job", "manager"] } },
  { name: "Ratings by department", share: [], definition: { measure: "headcount", groupBy: "division", mode: "date", from: today, to: today, interval: "year",
    filters: [{ field: "review", values: ["released"] }], fields: ["name", "division", "job", "rating", "review"] } },
];
const saved = await hr.get("/api/corehr/reports");
for (const report of REPORTS) {
  const there = saved.find((s) => s.name === report.name);
  if (there) { await hr.put(`/api/corehr/reports/${there.id}`, { name: report.name, definition: report.definition }); console.log(`"${report.name}" is already saved: definition brought up to date.`); continue; }
  const made = await hr.post("/api/corehr/reports", { name: report.name, definition: report.definition });
  if (report.share.length) await hr.put(`/api/corehr/reports/${made.id}/share`, { roleIds: report.share.map(role) });
  console.log(`Saved "${report.name}"${report.share.length ? `, shared with ${report.share.join(", ")}` : ""}.`);
}
