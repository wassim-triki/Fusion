// Deletes the leftover companies from Identity for good (Development only): every archived company that isn't in
// Platform's roster, plus any named with --also. The roster and the open preset copies always stay, by their ids.
// Core HR and Performance keep the deleted companies' rows. Lists only, unless --delete <count> names the exact number
// listed. Needs Identity and the gateway. Back up the databases first.
//   node .local-docs/agents/data/delete-old-companies.mjs [--also "TMS Consult R1"] [--delete 149]
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { PASSWORD } = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");

const BASE = "http://localhost:5000";
const read = (file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), "utf8"));
const option = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const also = option("--also");
const expected = option("--delete");

let token;
async function call(method, route, body) {
  const send = () => fetch(`${BASE}${route}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  let response = await send();
  if (response.status === 401 && token) {
    await signIn();
    response = await send();
  }
  return response;
}
async function signIn() {
  token = undefined;
  const response = await call("POST", "/api/identity/auth/login", { email: "admin@ey-hr.com", password: PASSWORD });
  const json = await response.json();
  token = (json.data ?? json).accessToken;
  if (!token) throw new Error(`Sign-in refused: ${response.status}`);
}

await signIn();
const json = await (await call("GET", "/api/identity/platform-admin/companies")).json();
const companies = json.data ?? json;
const presets = Object.values(read("./demo-presets.local.json").presets).map((entry) => entry.tenantId);
const roster = Object.values(read("./platform-roster.local.json").companies).map((entry) => entry.tenantId);
const archived = (company) => company.standing === "Archived";
const stays = (company) => roster.includes(company.tenantId) || (presets.includes(company.tenantId) && !archived(company));
const goes = companies.filter((company) => !stays(company) && (archived(company) || company.name === also));

console.log(`${companies.length} companies. Stay (${companies.length - goes.length}):`);
for (const company of companies.filter((item) => !goes.includes(item))) console.log(`  ${company.name} (${company.standing})`);
console.log(`Go: ${goes.length}, of which open: ${goes.filter((item) => !archived(item)).map((item) => item.name).join(", ") || "none"}`);

if (expected !== undefined) {
  if (Number(expected) !== goes.length) throw new Error(`Expected ${expected}, found ${goes.length}. Nothing was deleted.`);
  const started = Date.now();
  for (const [index, company] of goes.entries()) {
    const response = await call("DELETE", `/api/identity/platform-admin/dev-history/companies/${company.tenantId}`);
    if (response.status !== 204) throw new Error(`${company.name}: ${response.status}. Deleted before it: ${index}`);
    if ((index + 1) % 25 === 0 || index + 1 === goes.length) console.log(`deleted ${index + 1} in ${Math.round((Date.now() - started) / 1000)} s`);
  }
}
