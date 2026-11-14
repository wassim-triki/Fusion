// D-137 demo state: as Carthage's administrator, chooses the first person only invited (an open invitation, not yet
// joined) for the Manager role by name, so the role page shows "invited, starts on joining". Through the product API;
// idempotent (someone already waiting keeps their place). Run with the stack up.
const { BASE, login } = require("C:/Code/EY/Fusion/.agents/skills/fusion-dev/scripts/api.cjs");
const EMAIL = "amira.khelifi@example.test";

(async () => {
  const token = await login(EMAIL);
  const call = async (_email, method, path, body, options = {}) => {
    const response = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(options.headers ?? {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => null);
    if (!response.ok) throw new Error(method + " " + path + ": " + response.status + " " + JSON.stringify(json));
    return json;
  };
  const roles = await call(EMAIL, "GET", "/api/identity/core-access/roles");
  const manager = roles.data.roles.find((role) => role.isBuiltIn && role.holderKind === "team");
  if (!manager) throw new Error("No Manager role");
  const detail = (await call(EMAIL, "GET", `/api/identity/core-access/roles/${manager.id}`)).data;
  if (detail.holders.some((holder) => holder.invited)) {
    console.log("Someone invited already waits for Manager:", detail.holders.filter((holder) => holder.invited).map((holder) => holder.name).join(", "));
    return;
  }
  const candidates = (await call(EMAIL, "GET", "/api/identity/core-access/roles/candidates?search=")).data;
  const invited = candidates.find((candidate) => candidate.invited);
  if (!invited) throw new Error("Nobody is invited without having joined");
  const chosen = detail.holders.filter((holder) => holder.isChosen && !holder.invited).map((holder) => holder.userId);
  const saved = await call(EMAIL, "PUT", `/api/identity/core-access/roles/${manager.id}`, {
    name: detail.role.name,
    description: detail.role.description,
    cells: detail.role.cells,
    holderKind: detail.role.holderKind,
    conditions: detail.role.conditions,
    chosenUserIds: chosen,
    chosenInvitedEmployeeIds: [invited.employeeId],
  }, { headers: { "If-Match": `"${detail.role.version}"` } });
  console.log(`${invited.name} gets Manager on joining`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
