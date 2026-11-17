// B-514: Remind the N on the setup guide's finish, through the shell API. Who may remind everyone still waiting
// (an administrator who manages access), who may not (an employee, signed out), and that one company's reminder
// never reaches another's. Sends real reminders to the fresh preset's waiting invitations (Mailpit locally).
// node .local-docs/agents/data/journey-b514-remind.cjs [domain]
const path = require("path");
const { call, login } = require(path.join(__dirname, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));
const presets = require("./demo-presets.local.json");
const DOMAIN = process.argv[2] ?? presets.presets.fresh.domain;
const OTHER = presets.presets.midyear?.domain;
function check(label, condition) {
  console.log(`${condition ? "PASS" : "FAIL"} ${label}`);
  if (!condition) process.exitCode = 1;
}
(async () => {
  const remind = "/api/corehr/workforce/access-subjects/remind";
  const summary = "/api/corehr/workforce/access-subjects/summary";
  const admin = await login(`amira.khelifi@${DOMAIN}`);
  const employee = await login(`leila.baccouche@${DOMAIN}`);
  check("Signed out is refused", (await call("POST", remind, {})).status === 401);
  check("An employee is refused", (await call("POST", remind, {}, employee)).status === 403);
  // Nobody waiting yet: invite one person who isn't in Fusion, so there is someone to remind.
  if (!(await call("GET", summary, null, admin)).json?.data?.invitePendingCount) {
    const page = (await call("GET", "/api/corehr/workforce/access-subjects?access=NotInvited&page=1&pageSize=1", null, admin)).json?.data;
    const person = page?.items?.[0];
    if (person) {
      const sent = await call("POST", "/api/corehr/employees/people/invitations", { audience: "Chosen", employeeIds: [person.employeeId] }, admin);
      console.log(`invited ${person.displayName}: ${sent.status}`);
    }
  }
  const before = (await call("GET", summary, null, admin)).json?.data;
  const other = OTHER ? await login(`amira.khelifi@${OTHER}`) : null;
  const otherBefore = other ? (await call("GET", summary, null, other)).json?.data : null;
  const result = await call("POST", remind, {}, admin);
  const data = result.json?.data;
  check(`The administrator reminds everyone waiting (${data?.reminded} of ${before?.invitePendingCount})`,
    result.status === 200 && before?.invitePendingCount > 0 && data?.reminded + data?.failed === before?.invitePendingCount && data?.failed === 0);
  const after = (await call("GET", summary, null, admin)).json?.data;
  check("Everyone reminded still waits; nobody became active", after?.invitePendingCount === before?.invitePendingCount && after?.activeAccountCount === before?.activeAccountCount);
  if (other) {
    const otherAfter = (await call("GET", summary, null, other)).json?.data;
    check("Another company's invitations are untouched", JSON.stringify(otherAfter) === JSON.stringify(otherBefore));
  }
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });
