// B-516: the joiner's welcome and the company's welcome message, through the shell API. Who reads their own welcome,
// who may write the message (an administrator, not an employee, not signed out), and that one company's message never
// reaches another's. Leaves Mid-year with the drawing's message written by Amira (the demo data for the welcome).
// node .local-docs/agents/data/journey-b516-welcome.cjs [domain]
const path = require("path");
const { call, login } = require(path.join(__dirname, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));
const presets = require("./demo-presets.local.json");
const DOMAIN = process.argv[2] ?? presets.presets.midyear.domain;
const OTHER = presets.presets.fresh?.domain;
const MESSAGE =
  "Fusion is where our goals, 1:1s and feedback live from now on. Start with your photo and a few words about you, so your team knows who they work with.";
function check(label, condition) {
  console.log(`${condition ? "PASS" : "FAIL"} ${label}`);
  if (!condition) process.exitCode = 1;
}
(async () => {
  const welcome = "/api/corehr/me/welcome";
  const message = "/api/corehr/settings/welcome";
  const admin = await login(`amira.khelifi@${DOMAIN}`);
  const employee = await login(`leila.baccouche@${DOMAIN}`);
  check("Signed out, the welcome is refused", (await call("GET", welcome)).status === 401);
  check("Signed out, the message can't be written", (await call("PUT", message, { text: "x" })).status === 401);
  check("An employee can't read the message's settings", (await call("GET", message, null, employee)).status === 403);
  check("An employee can't write the message", (await call("PUT", message, { text: "Hijacked" }, employee)).status === 403);
  check("Too long is refused", (await call("PUT", message, { text: "a".repeat(601) }, admin)).status === 400);
  const saved = await call("PUT", message, { text: MESSAGE }, admin);
  check("The administrator writes it and becomes its author", saved.status === 200 && saved.json?.data?.authorName?.startsWith("Amira"));
  const mine = await call("GET", welcome, null, employee);
  const data = mine.json?.data;
  check("Leila reads her own welcome with the message", mine.status === 200 && data?.message?.text === MESSAGE && data?.me?.displayName?.startsWith("Leila"));
  check("Her welcome names her manager", Boolean(data?.manager?.displayName));
  check("A query can't choose someone else", JSON.stringify((await call("GET", `${welcome}?employeeId=00000000-0000-0000-0000-000000000001`, null, employee)).json?.data) === JSON.stringify(data));
  if (OTHER) {
    const other = await login(`amira.khelifi@${OTHER}`);
    const theirs = (await call("GET", message, null, other)).json?.data;
    check("Another company doesn't see this message", theirs?.text !== MESSAGE);
  }
})().catch((error) => { console.log("FAIL", String(error).split("\n")[0]); process.exit(1); });
