// Gives Platform's demo roster its logos (B-574, marks in roster-logos.mjs), saved through the product's brand API as
// each company's administrator. Keeps the name, colour, language and welcome line. A company whose administrator
// can't sign in (invitation not accepted, administrator gone, paused, archived) is skipped: only opening it again
// gives it a logo, which seed-platform-roster.mjs does. Re-running replaces the logos.
// Run: node .local-docs/agents/data/brand-platform-roster.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderLogos } from "./roster-logos.mjs";
const require = createRequire(import.meta.url);
const { call, login } = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");

const roster = JSON.parse(readFileSync(fileURLToPath(new URL("./platform-roster.json", import.meta.url)), "utf8"));
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL("./platform-roster.local.json", import.meta.url)), "utf8"));

const slug = (value) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");

const logos = await renderLogos(roster.companies);
let failed = 0;
for (const company of roster.companies) {
  if (!logos[company.key]) continue;
  if (!manifest.companies?.[company.key]?.tenantId) { console.log(company.key, "not built; run seed-platform-roster.mjs first"); failed++; continue; }

  const email = `${slug(company.admin[0])}.${slug(company.admin[1])}@${company.domain}`;
  let token;
  try { token = await login(email); } catch { token = null; }
  if (!token) { console.log(company.name, "skipped: its administrator can't sign in"); continue; }
  const context = await call("GET", "/api/identity/tenant-context/tenant-summary", undefined, token);
  if (context.status === 401) { console.log(company.name, "skipped: paused or archived"); continue; }
  const current = context.json?.data ?? {};
  const saved = await call("PUT", "/api/identity/brand", {
    name: current.name ?? company.name,
    color: current.brandColor ?? company.color,
    language: current.language ?? "en",
    logo: "replace",
    logoPng: logos[company.key],
    welcomeLine: current.welcomeLine ?? null,
  }, token);
  console.log(company.name, saved.status, saved.status === 200 ? "" : JSON.stringify(saved.json).slice(0, 240));
  if (saved.status !== 200) failed++;
}
if (failed) process.exit(1);
