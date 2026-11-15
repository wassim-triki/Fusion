// Live check that the company import's AI reads columns its rules can't (B-485: after replacing GROQ_API_KEY).
// Provisions a fresh company "AI Import Check <stamp>" (administrator ai.import.check.<stamp>@example.test, local
// password), activates its administrator from Mailpit, uploads a small people file whose English headers let the
// rules recognise a people sheet and whose French ones (job, manager, site) only the AI can read; the AI is asked only
// once the sheet is recognised. Prints how each column was read ("ai" = by the AI). Needs GROQ_API_KEY in Core HR.
// Changes data: one new company with one import not brought in. Safe to run again (new company each run).
//   node .local-docs/agents/data/check-org-import-ai-live.mjs
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const { BASE, MAILPIT, PASSWORD, call, login } = require(path.join(here, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));

const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
const company = `AI Import Check ${stamp}`;
const email = `ai.import.check.${stamp}@example.test`;
const ok = (cond, label, detail = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!cond) process.exitCode = 1;
  return cond;
};

const platform = await login("admin@ey-hr.com");
const provisioned = await call("POST", "/api/identity/platform-admin/tenants", {
  name: company, locale: "en-US", timeZone: "Africa/Tunis", industry: "Technology",
  modules: ["Performance"], administratorEmail: email, administratorFirstName: "Ines", administratorLastName: "Check",
  idempotencyKey: `ai-import-check-${stamp}`,
}, platform);
ok(provisioned.status < 300, "Provision a fresh company", `${provisioned.status}`);

let credential;
for (let i = 0; i < 20 && !credential; i++) {
  const list = await (await fetch(`${MAILPIT}/api/v1/search?query=to:${encodeURIComponent(email)}`)).json();
  const message = list.messages?.[0];
  if (message) {
    const full = await (await fetch(`${MAILPIT}/api/v1/message/${message.ID}`)).json();
    const raw = `${full.Text ?? ""}\n${full.HTML ?? ""}`.match(/[?&]credential=([^&"'<>\s]+)/)?.[1];
    if (raw) credential = decodeURIComponent(raw.replace(/&amp;/g, "&"));
  }
  if (!credential) await new Promise((resolve) => setTimeout(resolve, 1000));
}
ok(Boolean(credential), "Bootstrap invitation arrives in Mailpit");
const activated = await fetch(`${BASE}/api/identity/tenant-activation`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ credential, password: PASSWORD, firstName: "Ines", lastName: "Check" }),
});
const activatedBody = await activated.json();
const token = activatedBody?.data?.accessToken ?? activatedBody?.data?.token;
ok(activated.ok && Boolean(token), "Administrator activates", `${activated.status}`);

const csv = [
  "Employee ID,First name,Last name,Intitulé du poste,Responsable hiérarchique,Start date,Site d'affectation",
  "A-001,Leila,Ben Salah,Directrice générale,,2019-03-01,Tunis",
  "A-002,Karim,Trabelsi,Responsable financier,A-001,2020-06-15,Tunis",
  "A-003,Sami,Gharbi,Comptable,A-002,2021-09-01,Sfax",
  "A-004,Nour,Haddad,Développeuse,A-001,2022-01-10,Sousse",
].join("\n");
const form = new FormData();
form.append("files", new Blob([csv], { type: "text/csv" }), "effectifs.csv");
form.append("companyName", company);
const started = Date.now();
const upload = await fetch(`${BASE}/api/corehr/imports`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
const body = await upload.json().catch(() => null);
ok(upload.ok, "Upload the people file", `${upload.status} in ${Date.now() - started} ms`);

const readings = [];
JSON.stringify(body?.data ?? {}, (key, value) => {
  if (value && typeof value === "object" && "state" in value && "index" in value) readings.push(`${value.header ?? value.index}→${value.field ?? "-"} [${value.state}]`);
  return value;
});
console.log("columns:", readings.join("; ") || JSON.stringify(body?.data?.files?.[0]?.sheets?.[0] ?? body).slice(0, 600));
ok(readings.some((r) => r.endsWith("[ai]")), "The AI read at least one column");
console.log(`Company administrator: ${email} (local password).`);
