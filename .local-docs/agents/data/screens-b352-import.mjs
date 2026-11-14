// B-352 screens: the redrawn import, one screen per surface, dark at 1440x900 through the shell, in a company provisioned
// for the run: What Fusion understood (the Grade question on its column), Review (things to settle, people by team),
// bringing in, done. It also proves B-366 through the API: adding PGC as a new unit leaves the check's choices as they were.
//   node .local-docs/agents/data/screens-b352-import.mjs
// Writes .local-docs/agents/plans/B-352-screens/.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { as } from "./demo-presets/client.mjs";
import { activateBootstrap, organization, PLATFORM_ADMIN, roster } from "./demo-presets/foundation.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const { BASE, call, login } = require(path.join(here, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));
const OUT = path.join(here, "..", "plans", "B-352-screens");
const WORK = path.join(here, "demo-presets", ".work", "b352");
await fs.mkdir(OUT, { recursive: true });
await fs.mkdir(WORK, { recursive: true });

const stamp = Date.now().toString(36);
const domain = `carthage-${stamp}.example.test`;
const today = new Date().toISOString().slice(0, 10);
const people = roster(domain, today);
const { rows: units } = organization();

// ---------- the files ----------
const csv = (rows) => rows.map((cells) => cells.map((cell) => {
  const text = String(cell ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}).join(",")).join("\n");
const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const grade = (title) => (/^Chief/.test(title) ? (title.includes("Executive") ? "E1" : "E2") : /^VP/.test(title) ? "M2" : /Manager$/.test(title) ? "M1" : /^Senior|Architect/.test(title) ? "L4" : "L3");
const numberOf = new Map(people.map((p) => [p.workerReference, p.employeeNumber]));
const qa = people.filter((p) => p.title === "QA Automation Engineer");
const hiba = people.find((p) => p.firstName === "Hiba") ?? people[40];
const staff = people.map((p) => [
  p.employeeNumber, p.name, p.email, p === qa.at(-1) ? "QA Automation Eng." : p.title, grade(p.title),
  p === hiba ? "PGC" : p.organization, numberOf.get(p.managerReference) ?? "", p.location, dmy(p.startDate),
  String(2400 + ((p.index * 137) % 7000)), "Active",
]);
const leavers = [["CDG-201", "Walid Hamdi", `walid.hamdi@${domain}`, "Software Engineer", "L3", "CDG-TECH-2-D1-T1", "CDG-006", "Tunis", "03/02/2019", "3100", "Left"],
  ["CDG-202", "Sarra Jlassi", `sarra.jlassi@${domain}`, "Product Analyst", "L3", "CDG-TECH-1-D1-T1", "CDG-005", "Sfax", "11/09/2020", "2900", "Left"],
  ["CDG-203", "Karim Ayari", `karim.ayari@${domain}`, "Finance Analyst", "L3", "CDG-CORP-1-D1-T1", "CDG-009", "Tunis", "21/06/2018", "3000", "Left"]];
const peoplePath = path.join(WORK, "people.csv");
const unitsPath = path.join(WORK, "units.csv");
await fs.writeFile(peoplePath, csv([["Emp No", "Full name", "Email", "Position", "Grade", "Dept", "Reports to", "Location", "Start", "Salary", "Status"], ...staff, ...leavers]));
await fs.writeFile(unitsPath, csv([["Code", "Unit", "Parent", "Type"], ...units.map(([, code, name, type, parent]) => [code, name, parent, type === "Organization" ? "Company" : type])]));

// ---------- the company ----------
const company = "Carthage Digital Group";
const admin = people[1].email;
await as(PLATFORM_ADMIN).post("/api/identity/platform-admin/tenants", {
  name: `${company} ${stamp}`, locale: "en-US", timeZone: "Africa/Tunis", industry: "Technology", modules: ["Performance"],
  administratorEmail: admin, administratorFirstName: "Amira", administratorLastName: "Khelifi", idempotencyKey: `screens-b352-${crypto.randomUUID()}`,
});
await activateBootstrap(admin);
const token = await login(admin);
console.log(`company ${company} ${stamp}, administrator ${admin}`);

async function upload(files) {
  const form = new FormData();
  for (const file of files) form.append("files", new Blob([await fs.readFile(file)], { type: "text/csv" }), path.basename(file));
  form.append("companyName", company);
  const response = await fetch(`${BASE}/api/corehr/imports`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  return (await response.json()).data;
}
async function change(method, route, version, body) {
  const response = await fetch(`${BASE}${route}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "If-Match": `"${version}"` }, body: JSON.stringify(body ?? {}) });
  const json = await response.json();
  if (!response.ok) throw new Error(`${method} ${route} ${response.status} ${JSON.stringify(json).slice(0, 300)}`);
  return json.data;
}

// ---------- the screens ----------
const browser = await chromium.launch();
const signIn = (await call("POST", "/api/identity/auth/login", { email: admin, password: process.env.FUSION_LOCAL_PASSWORD })).json.data;
const auth = { accessToken: signIn.accessToken, refreshToken: signIn.refreshToken, accessTokenExpiration: signIn.accessTokenExpiration,
  user: { userId: signIn.userId, tenantId: signIn.tenantId ?? null, tenantMembershipId: signIn.tenantMembershipId ?? null,
    moduleEntitlements: signIn.moduleEntitlements ?? [], email: signIn.email, fullName: signIn.fullName, roles: signIn.roles,
    employeeId: signIn.employeeId ?? null, accessProfiles: signIn.accessProfiles ?? [], effectivePermissions: signIn.effectivePermissions ?? [],
    language: signIn.language, notificationPopups: signIn.notificationPopups, notificationSound: signIn.notificationSound } };
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await context.addCookies([{ name: "ey_hr_authenticated", value: "true", url: BASE }, { name: "NEXT_LOCALE", value: "en", url: BASE }]);
await context.addInitScript(({ auth }) => { localStorage.setItem("theme", "dark"); localStorage.setItem("ey_hr_auth", JSON.stringify(auth)); }, { auth });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).split("\n")[0]));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text().split("\n").slice(0, 3).join(" / ").slice(0, 400)); });
async function shot(name) {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, `${name}${process.env.SHOT_SUFFIX ?? ""}.png`) });
  console.log(`  ${name}.png${errors.length ? ` page errors: ${errors.splice(0).join(" | ")}` : ""}`);
}
try {  let session = await upload([peoplePath, unitsPath]);
  await page.goto(`${BASE}/core/import/${session.id}`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await page.getByRole("heading", { name: "Fusion read your 2 files" }).waitFor({ timeout: 240_000 }).catch(async (error) => { await page.screenshot({ path: path.join(OUT, "fail.png") }); console.log("url", page.url(), "errors", errors.join(" | "), (await page.innerText("body")).slice(0, 600)); throw error; });
  await page.getByText(/Is Grade the job's level\?/).waitFor({ timeout: 30_000 });
  await shot("01-understood");

  const question = session.questions.find((item) => item.header === "Grade");
  session = await change("PUT", `/api/corehr/imports/${session.id}/answers`, session.version, { key: question.key, value: "jobLevel" });
  console.log(`families: ${[...new Set(session.chart.jobs.map((job) => job.family).filter(Boolean))].join(", ") || "none"} (suggested: ${session.chart.jobs.filter((job) => job.familySuggested).length} of ${session.chart.jobs.length} jobs)`);
  console.log(`checks: ${session.checks.map((check) => `${check.kind}${check.answer ? `=${check.answer}` : ""}`).join(", ")}`);
  await page.goto(`${BASE}/core/import/${session.id}?step=review`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await page.getByRole("heading", { name: `Review ${company}` }).waitFor({ timeout: 240_000 });
  await page.getByText(/to settle$/).first().waitFor({ timeout: 30_000 });
  await shot("02-review");

  // B-366: add the missing unit; the check keeps the same choices, the added unit isn't offered back.
  const unit = session.checks.find((check) => check.kind === "unitMissing");
  const before = JSON.stringify(unit.options);
  session = await change("PUT", `/api/corehr/imports/${session.id}/answers`, session.version, { key: unit.key, value: "add" });
  const after = session.checks.find((check) => check.key === unit.key);
  if (JSON.stringify(after.options) !== before || after.answer !== "add") throw new Error(`B-366: options moved: ${JSON.stringify(after)}`);
  console.log(`B-366: after "add", options unchanged: ${after.options.map((option) => `${option.key}:${option.label}`).join(" | ")}`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText(/Add PGC as a new unit/).waitFor({ timeout: 60_000 });
  if (await page.getByRole("button", { name: /^Put .* in / }).count()) throw new Error("B-366: a settled check still shows its other option");

  for (const check of session.checks.filter((item) => item.answer === null))
    session = await change("PUT", `/api/corehr/imports/${session.id}/answers`, session.version, { key: check.key, value: (check.options.find((option) => option.lean) ?? check.options[0]).key });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /^Bring in \d+ people/ }).waitFor({ timeout: 240_000 });
  await page.getByRole("button", { name: /^Bring in \d+ people/ }).click();
  await page.getByRole("heading", { name: `Bringing in ${company}` }).waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => /\n[1-9]\d*\s*\nof \d+ people/.test(document.body.innerText), null, { timeout: 60_000 }).catch(() => {});
  await page.screenshot({ path: path.join(OUT, `03-bringing-in${process.env.SHOT_SUFFIX ?? ""}.png`) });
  console.log("  03-bringing-in.png");
  await page.getByRole("heading", { name: `${company} is in Fusion` }).waitFor({ timeout: 300_000 });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT, "check-transition.png") });
  await page.waitForTimeout(1500);
  await shot("04-done");
  const done = (await call("GET", `/api/corehr/imports/${session.id}`, null, token)).json.data;
  console.log(`brought in: ${JSON.stringify(done.result && { people: done.result.people, units: done.result.units, jobs: done.result.jobs, lines: done.result.reportingLines })}`);
} finally {
  await browser.close();
}