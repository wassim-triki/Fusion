// Rehearsal rewind (B-548): TMS Consult as it stands at act 1 step 6, again and again. Deletes the company opened in
// the last run (Development only, B-576), opens it again under its plain name and address as the platform admin,
// activates Nadia from the invitation in Mailpit with "Do you work here? yes" (her first record, as the browser does),
// drops the walkthrough workbook as her, so the import waits on the chart with its questions open. Its logo and colour are set as step 1 does.
// Run: node .local-docs/agents/data/rewind-to-review.mjs   (needs the stack and Mailpit; ~1 minute)
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as, BASE, Refused } from "./demo-presets/client.mjs";
import { activateBootstrap, PLATFORM_ADMIN, emailFor } from "./demo-presets/foundation.mjs";
import { COMPANY } from "./demo-presets/company-data.mjs";
import { companyMark } from "./demo-presets/company.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const domain = COMPANY.domain;
const admin = COMPANY.people.find((p) => p.role === "admin");
const adminEmail = emailFor(admin.first, admin.last, domain);
const node = (script, ...args) => execFileSync(process.execPath, [path.join(here, script), ...args], { stdio: "inherit" });

node("delete-company.mjs", COMPANY.name);
const provisioned = await as(PLATFORM_ADMIN).post("/api/identity/platform-admin/tenants", {
  name: COMPANY.name, locale: "en-US", timeZone: "Africa/Tunis", industry: COMPANY.industry, modules: ["Performance"],
  administratorEmail: adminEmail, administratorFirstName: admin.first, administratorLastName: admin.last,
  idempotencyKey: `rewind-${crypto.randomUUID()}`,
});
console.log(`Opened ${COMPANY.name} (${provisioned?.tenantId ?? provisioned?.id}).`);

// Mailpit keeps the last run's invitation to the same address: the newest one is this run's.
await activateBootstrap(adminEmail, admin.first, admin.last);
const nadia = as(adminEmail);
// Step 1's brand: the logo and the blue, as Platform's Open a company sets them.
await nadia.put("/api/identity/brand", { name: COMPANY.name, color: COMPANY.color, language: "en", logo: "replace", logoPng: companyMark().toString("base64"), welcomeLine: null });
await nadia.post("/api/corehr/me/first-person", { firstName: admin.first, lastName: admin.last, jobTitle: "HR Admin", companyName: COMPANY.name });
console.log(`${admin.first} ${admin.last} activated, with her first record.`);

node("make-walkthrough-import-files.mjs", domain);
const year = new Date().toISOString().slice(0, 4);
const file = path.join(here, "demo-presets", ".work", "walkthrough", `${COMPANY.name} - Headcount ${year}.xlsx`);
// Her record changed her authority, so the earlier session is stale: sign in again.
const { login } = createRequire(import.meta.url)("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const token = await login(adminEmail);
const form = new FormData();
form.append("files", new Blob([await fs.readFile(file)]), path.basename(file));
form.append("companyName", COMPANY.name);
const started = await fetch(`${BASE}/api/corehr/imports`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
const json = await started.json().catch(() => null);
if (started.status >= 400) throw new Refused("POST", "/api/corehr/imports", started.status, json);
const state = json.data;
// No leans: they would answer the chart's questions too, and those are the beat.
const open = state.checks.filter((check) => check.answer === null).map((check) => check.kind);
console.log(`\nReady at step 6: http://tms-consult.localhost:3000/core/import/${state.id}?step=review`);
console.log(`Sign in as ${adminEmail} (the local password). Open questions: ${open.join(", ") || "none"}.`);
