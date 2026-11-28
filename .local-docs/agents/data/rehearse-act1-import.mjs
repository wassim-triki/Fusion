// B-566: act 1 from its third beat through the API, to see what Fusion makes of the demo workbook before a rehearsal:
// opens the company (demo-company.json) with its HR administrator, activates them from Mailpit, writes the workbook and
// logo for that domain (make-walkthrough-import-files.mjs), drops the workbook as the administrator would and prints
// what Fusion understood: each sheet's kind, the facts, every check still asking, what is left out. With --bring-in it
// leans on Fusion's suggestions and brings everyone in. Opens under a stamped name and archives it after: a
// company keeps its address for good, so a rehearsal under the plain name would take the plain name's address from act 1 (B-568).
//   node .local-docs/agents/data/rehearse-act1-import.mjs [--bring-in] [--keep]
// Uses AI (CoreHR's CompanyImportAi) when the service has a key: one call per run.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BASE, as, sleep } from "./demo-presets/client.mjs";
import { activateBootstrap, emailFor, PLATFORM_ADMIN } from "./demo-presets/foundation.mjs";
import { COMPANY } from "./demo-presets/company-data.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const bringIn = process.argv.includes("--bring-in");
const keep = process.argv.includes("--keep");
const stamp = new Date().toISOString().slice(0, 16).replace(/\D/g, "");
const domain = `act1-${stamp}.${COMPANY.domain}`;
const admin = COMPANY.people.find((p) => p.role === "admin");
const adminEmail = emailFor(admin.first, admin.last, domain);
const platform = as(PLATFORM_ADMIN);

async function versioned(token, route, version, body = {}) {
  const response = await fetch(`${BASE}${route}`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "If-Match": `"${version}"` }, body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  if (response.status >= 400) throw new Error(`${route}: ${response.status} ${JSON.stringify(json).slice(0, 400)}`);
  return json.data;
}

const opened = await platform.post("/api/identity/platform-admin/tenants", {
  name: `${COMPANY.name} · act 1 ${stamp}`, locale: "en-US", timeZone: "Africa/Tunis", industry: COMPANY.industry, modules: ["Performance"],
  administratorEmail: adminEmail, administratorFirstName: admin.first, administratorLastName: admin.last,
  idempotencyKey: `act1-${crypto.randomUUID()}`,
});
const tenantId = opened.tenantId ?? opened.id;
await platform.put(`/api/identity/platform-admin/tenants/${tenantId}/sandbox`, { sandbox: true }); // a practice copy (B-571)
console.log(`opened ${COMPANY.name} (${tenantId}) for ${adminEmail}`);
try {
  await activateBootstrap(adminEmail, admin.first, admin.last);
  const hr = as(adminEmail);
  const token = await hr.auth();
  execFileSync(process.execPath, [path.join(here, "make-walkthrough-import-files.mjs"), domain], { stdio: "ignore" });
  const file = path.join(here, "demo-presets", ".work", "walkthrough", `${COMPANY.name} - Headcount ${stamp.slice(0, 4)}.xlsx`);

  const form = new FormData();
  form.append("files", new Blob([await fs.readFile(file)]), path.basename(file));
  form.append("companyName", COMPANY.name);
  const started = Date.now();
  const response = await fetch(`${BASE}/api/corehr/imports`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const json = await response.json().catch(() => null);
  if (response.status >= 400) throw new Error(`upload: ${response.status} ${JSON.stringify(json).slice(0, 600)}`);
  let session = json.data;
  console.log(`read in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(`sheets: ${session.files.flatMap((f) => f.sheets.map((s) => `${s.name} → ${s.kind}`)).join("; ")}`);
  console.log(`facts: ${session.facts.map((f) => `${f.kind}${f.count != null ? ` ${f.count}` : ""}`).join(", ")}`);
  console.log(`left out: ${session.leftOut.map((l) => `${l.kind}${l.column ? ` ${l.column}` : ""}${l.count != null ? ` (${l.count})` : ""}`).join(", ") || "nothing"}`);
  console.log(`${session.openCount} open of ${session.checks.length} checks:`);
  for (const c of session.checks) console.log(`  ${c.answer ? "answered" : "OPEN    "} ${c.kind}${c.personName ? ` · ${c.personName}` : ""}${c.value ? ` · ${c.value}` : ""}${c.lean ? ` (Fusion leans: ${JSON.stringify(c.lean).slice(0, 80)})` : ""}`);

  if (bringIn) {
    if (session.openCount > 0) session = await versioned(token, `/api/corehr/imports/${session.id}/leans`, session.version);
    if (!session.canBringIn) throw new Error(`still asking after the leans: ${session.checks.filter((c) => !c.answer).map((c) => c.kind).join(", ")}`);
    session = await versioned(token, `/api/corehr/imports/${session.id}/bring-in`, session.version, { fingerprint: session.fingerprint });
    for (let i = 0; session.status !== "BroughtIn"; i++) {
      if (session.status === "Open" || i > 180) throw new Error(`bring-in: ${session.lastFailure ?? session.status}`);
      await sleep(1000);
      session = await hr.get(`/api/corehr/imports/${session.id}`);
    }
    console.log(`brought in: ${JSON.stringify(session.result)}`);
  }
} finally {
  if (!keep) {
    await platform.post(`/api/identity/platform-admin/tenants/${tenantId}/archive`, {});
    console.log("archived");
  }
}
