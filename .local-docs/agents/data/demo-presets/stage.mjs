// B-807: what Nadia chooses on stage in chapter 1 (live map 1.14 to the Fields look), so a copy reads as the company the
// audience watched being set up: the HR role held by a rule (anyone in HR Operations) that only sees Invitations and
// sign-in, a Skills field seen by managers and HR, approvals for Job and unit only. AI and Ask Fusion are on by default.
// Through the product API as the HR administrator; safe to run again.
const UNIT = "TMS-COR-PPL-T1";

function findUnit(nodes, code) {
  for (const node of nodes ?? []) {
    if (node.unit?.code === code) return node.unit;
    const hit = findUnit(node.children, code);
    if (hit) return hit;
  }
  return null;
}

export async function stageChoices(hr, log) {
  const today = new Date().toISOString().slice(0, 10);
  const hierarchy = await hr.get(`/api/corehr/organization/hierarchy?asOf=${today}`);
  const unit = findUnit(hierarchy.roots, UNIT);
  if (!unit) throw new Error(`Unit ${UNIT} not found.`);

  const { roles } = await hr.get("/api/identity/core-access/roles");
  const hrRole = roles.find((r) => /^hr$/i.test(r.name));
  if (!hrRole) throw new Error("The HR role is missing.");
  const { role } = await hr.get(`/api/identity/core-access/roles/${hrRole.id}`);
  await hr.put(`/api/identity/core-access/roles/${role.id}`, {
    name: role.name, description: role.description,
    cells: role.cells.map((cell) => cell.areaId === "signin" ? { ...cell, level: "see" } : cell),
    holderKind: "rule", conditions: [{ kind: "unit", targetId: unit.id }], chosenUserIds: [],
  }, { headers: { "If-Match": `"${role.version}"` } });

  const fields = await hr.get("/api/corehr/settings/fields");
  if (!fields.fields.some((f) => f.key === "skills")) {
    const next = fields.fields.map(({ builtIn: _b, sourceKey: _s, ...f }) => f);
    next.push({ id: null, key: "skills", label: "Skills", area: "About", type: "Tags", changedBy: "Employee", visible: true,
      visibleToEmployee: false, visibleToManager: true, required: false, sortOrder: 20, galleryKey: "skills" });
    await hr.put("/api/corehr/settings/fields", { fields: next }, fields.version ? { headers: { "If-Match": `"${fields.version}"` } } : {});
  }

  await hr.put("/api/corehr/changes/approvals", { required: ["job"] });
  log("stage choices: HR held by a rule (HR Operations, sign-in seen), Skills for managers and HR, approvals for Job and unit");
}
