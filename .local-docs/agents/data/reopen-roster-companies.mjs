// Archives roster companies through the platform API and forgets them in platform-roster.local.json, so the next
// seed-platform-roster.mjs run opens them again from platform-roster.json (new name, logo at opening, same story).
// An archived company keeps its name and address, so rename the entry in platform-roster.json first.
// Run: node .local-docs/agents/data/reopen-roster-companies.mjs r08 r09   then   seed-platform-roster.mjs
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as } from "./demo-presets/client.mjs";
import { PLATFORM_ADMIN } from "./demo-presets/foundation.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(here, "platform-roster.local.json");
const manifest = JSON.parse(await fs.readFile(MANIFEST, "utf8"));
const platform = as(PLATFORM_ADMIN);

const keys = process.argv.slice(2);
if (keys.length === 0) throw new Error("Name the roster keys to reopen, e.g. r08 r09");
for (const key of keys) {
  const entry = manifest.companies[key];
  if (!entry) { console.log(key, "not built; nothing to archive"); continue; }
  await platform.post(`/api/identity/platform-admin/tenants/${entry.tenantId}/archive`);
  delete manifest.companies[key];
  await fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 2));
  console.log(key, "archived", entry.tenantId);
}
