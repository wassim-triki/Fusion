// Sets which changes wait for HR's approval in a company, as its administrator, through the product API.
// node .local-docs/agents/data/set-change-approvals.cjs <admin email> [type ...]
// Types: job manager place leave leaving homeAddress, or none. Default: job manager (a manager's move waits for HR).
const { call, login } = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");

(async () => {
  const [email, ...types] = process.argv.slice(2);
  if (!email) throw new Error("Give the administrator's email.");
  const required = types[0] === "none" ? [] : types.length ? types : ["job", "manager"];
  const token = await login(email);
  const r = await call("PUT", "/api/corehr/changes/approvals", { required }, token);
  if (r.status !== 200) throw new Error(`${r.status} ${JSON.stringify(r.json).slice(0, 300)}`);
  const on = (r.json.data ?? r.json).types.filter((t) => t.required).map((t) => t.type);
  console.log(`approval needed for: ${on.join(", ") || "nothing"}`);
})().catch((e) => { console.error(e.message); process.exit(1); });
