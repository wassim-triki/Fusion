// B-530: Mouna Kooli holds the HR role in a demo company, chosen through the product API by Amira Khelifi, the
// administrator, so Home shows HR's view (D-149) on a real person. Mouna stays an employee otherwise (not an
// administrator), which is what HR's Home needs. Checks she then reads Core HR's people as HR. Safe to run twice.
// node .local-docs/agents/data/hr-for-mouna.cjs [domain]   (default: the midyear preset; stack up; FUSION_LOCAL_PASSWORD set)
const path = require("path");
const { BASE, call, login } = require(path.join(__dirname, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));
const presets = require("./demo-presets.local.json");
const DOMAIN = process.argv[2] ?? presets.presets.midyear.domain;
const MOUNA = `mouna.kooli@${DOMAIN}`;

const data = (response, what) => {
  if (response.status >= 300) throw new Error(`${what}: ${response.status} ${JSON.stringify(response.json).slice(0, 300)}`);
  return response.json?.data;
};

(async () => {
  const amira = await login(`amira.khelifi@${DOMAIN}`);
  const list = data(await call("GET", "/api/identity/core-access/roles", null, amira), "roles");
  const hr = (list.roles ?? list).find((role) => role.name === "HR");
  if (!hr) throw new Error("No HR role in this company.");
  const { role, holders } = data(await call("GET", `/api/identity/core-access/roles/${hr.id}`, null, amira), "HR");
  const chosen = holders.filter((holder) => holder.isChosen).map((holder) => holder.userId);
  const candidates = data(await call("GET", "/api/identity/core-access/roles/candidates?search=Mouna", null, amira), "people");
  const mouna = holders.find((holder) => holder.email === MOUNA) ?? (candidates ?? []).find((person) => person.email === MOUNA && person.userId);
  if (!mouna?.userId) throw new Error("Mouna Kooli has no account in this company.");
  if (chosen.includes(mouna.userId)) console.log("HR: Mouna already chosen");
  else {
    const response = await fetch(`${BASE}/api/identity/core-access/roles/${role.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${amira}`, "If-Match": `"${role.version}"` },
      body: JSON.stringify({
        name: role.name, description: role.description, cells: role.cells, holderKind: role.holderKind,
        conditions: role.conditions, chosenUserIds: [...chosen, mouna.userId],
      }),
    });
    if (!response.ok) throw new Error(`HR: ${response.status} ${(await response.text()).slice(0, 300)}`);
    console.log(`HR: Mouna chosen (${chosen.length + 1} chosen)`);
  }
  const me = await login(MOUNA);
  const access = data(await call("GET", "/api/identity/core-access/me", null, me), "me");
  const grants = (access?.effectivePermissions ?? []).map((grant) => grant.permissionKey ?? grant.key ?? grant);
  console.log(`Mouna holds core.employee.manage: ${grants.includes("core.employee.manage")}`);
  const admins = data(await call("GET", "/api/identity/tenant-access/administrators", null, amira), "administrators");
  console.log(`Mouna is an administrator: ${admins.some((admin) => admin.name === "Mouna Kooli")}`);
})().catch((error) => { console.error(String(error).slice(0, 500)); process.exit(1); });
