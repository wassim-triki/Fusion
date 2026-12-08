// B-669: after Core HR's database is rebuilt, the roster companies still stand in Identity with nobody in them. This
// deletes every company in platform-roster.local.json from Identity (Development only, as delete-company.mjs) and
// forgets it, so the next seed-platform-roster.mjs run opens each one again, whole, under the same name and address.
// Run: node .local-docs/agents/data/reset-platform-roster.mjs   then   seed-platform-roster.mjs --tidy
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as } from "./demo-presets/client.mjs";
import { PLATFORM_ADMIN } from "./demo-presets/foundation.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(here, "platform-roster.local.json");
const manifest = JSON.parse(await fs.readFile(MANIFEST, "utf8"));
const platform = as(PLATFORM_ADMIN);

for (const [key, entry] of Object.entries(manifest.companies)) {
  try {
    await platform.call("DELETE", `/api/identity/platform-admin/dev-history/companies/${entry.tenantId}`);
    console.log(key, "deleted", entry.tenantId);
  } catch (error) {
    if (error.status !== 404) throw error;
    console.log(key, "already gone", entry.tenantId);
  }
  delete manifest.companies[key];
  await fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 2));
}
