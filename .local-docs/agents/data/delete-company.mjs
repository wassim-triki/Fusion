// B-576: deletes a local company from Identity so a rehearsal can open it again under the same name, address and
// administrator email (Development only; archiving keeps all three for good). Finds the company by its exact name.
//   node .local-docs/agents/data/delete-company.mjs "TMS Consult"
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { call, login } = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");

const name = process.argv[2];
if (!name) throw new Error('Give the company\'s exact name, e.g. "TMS Consult"');
const token = await login("admin@ey-hr.com");
const list = await call("GET", "/api/identity/platform-admin/companies", undefined, token);
const companies = (list.json?.data ?? list.json ?? []).filter((item) => item.name === name);
if (companies.length === 0) {
  console.log(`No company named ${name}.`);
  process.exit(0);
}
for (const company of companies) {
  const result = await call("DELETE", `/api/identity/platform-admin/dev-history/companies/${company.tenantId}`, undefined, token);
  if (result.status !== 204) throw new Error(`${company.name}: ${result.status}`);
  console.log(`Deleted ${company.name} (${company.tenantId}).`);
}
