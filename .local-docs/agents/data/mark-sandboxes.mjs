// B-571: marks every company that isn't one of Platform's demo roster as a sandbox (the demo presets' copies, the
// rehearsals' act 1 companies, the journeys' leftovers), so Platform's Home, sidebar and feed show only the roster.
// New preset and rehearsal copies mark themselves; run this once on a machine with older ones, and again any time a
// journey leaves companies behind. `--undo <tenantId>` makes one a customer again.
// Run: node .local-docs/agents/data/mark-sandboxes.mjs [--undo <tenantId>]   (needs the stack)
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as } from "./demo-presets/client.mjs";
import { PLATFORM_ADMIN } from "./demo-presets/foundation.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const platform = as(PLATFORM_ADMIN);
const sandbox = (tenantId, value) => platform.put(`/api/identity/platform-admin/tenants/${tenantId}/sandbox`, { sandbox: value });

const undo = process.argv.indexOf("--undo");
if (undo > 0) {
  await sandbox(process.argv[undo + 1], false);
  console.log(`${process.argv[undo + 1]} is a customer again`);
  process.exit(0);
}

const roster = JSON.parse(await fs.readFile(path.join(here, "platform-roster.local.json"), "utf8"));
const customers = new Set(Object.values(roster.companies).map((company) => company.tenantId));
const companies = await platform.get("/api/identity/platform-admin/companies");
let marked = 0;
for (const company of companies) {
  if (customers.has(company.tenantId) || company.sandbox) continue;
  await sandbox(company.tenantId, true);
  marked++;
}
console.log(`${marked} marked as sandboxes; ${customers.size} roster companies left as customers`);
