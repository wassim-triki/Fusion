// B-503: turns Ask Fusion on for every active company, as the platform administrator, through the same switch the
// tenant record's Products tab uses. Already on stays on (the service records nothing then). People pick it up as their
// session renews; sign out and in to see the bubble at once.
const path = require("path");
const { call, login, PASSWORD } = require(path.join(__dirname, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));

(async () => {
  if (!PASSWORD) throw new Error("Set FUSION_LOCAL_PASSWORD.");
  const admin = await login("admin@ey-hr.com");
  const tenants = [];
  for (let page = 1; ; page++) {
    const r = await call("GET", `/api/identity/platform-admin/tenants?filter=Active&pageSize=50&page=${page}`, null, admin);
    if (r.status !== 200) throw new Error(`Listing companies: ${r.status}`);
    tenants.push(...r.json.data.rows);
    if (tenants.length >= r.json.data.totalCount || r.json.data.rows.length === 0) break;
  }
  let turnedOn = 0;
  for (const tenant of tenants) {
    if ((tenant.modules ?? []).includes("Assistant")) continue;
    const r = await call("POST", `/api/identity/platform-admin/tenants/${tenant.tenantId}/products/Assistant`, null, admin);
    console.log(`${r.status === 200 ? "on  " : "FAIL"} ${tenant.name}${r.status === 200 ? "" : `  (${r.status})`}`);
    if (r.status === 200) turnedOn++;
  }
  console.log(`Ask Fusion on for ${turnedOn} more of ${tenants.length} active companies.`);
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
