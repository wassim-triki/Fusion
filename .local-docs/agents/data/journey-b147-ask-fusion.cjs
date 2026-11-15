// B-147 build 1, Ask Fusion through the shell: who may ask, company isolation, the company switch, and a live answer.
// Carthage · Mid-year as Mariam Gharbi (manager of Aicha) and Aicha Bouazizi (employee); Carthage · Planning for the
// other company. Turns the Mid-year switch off as Amira and back on; changes nothing else.
const path = require("path");
const { call, login, BASE, PASSWORD } = require(path.join(__dirname, "../../../.agents/skills/fusion-dev/scripts/api.cjs"));

const MID = "midyear-14.example.test";
const OTHER = "planning-10.example.test";
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The AI provider's free tier allows a few questions a minute: a "busy" answer waits a minute and asks once more.
async function ask(token, question, page = "/", again = true) {
  const r = await fetch(`${BASE}/api/assistant/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "Accept-Language": "en" },
    body: JSON.stringify({ question, page, history: [] }),
  });
  const text = await r.text();
  const events = r.ok ? text.split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
  if (again && events.length === 1 && events[0].code === "busy") {
    await wait(60_000);
    return ask(token, question, page, false);
  }
  return { status: r.status, events };
}

async function keyOf(token, name) {
  const r = await call("GET", `/api/corehr/search?q=${encodeURIComponent(name)}`, null, token);
  return r.json?.data?.people?.find((p) => p.displayName.startsWith(name))?.employeeKey;
}

(async () => {
  if (!PASSWORD) throw new Error("Set FUSION_LOCAL_PASSWORD.");
  const mariam = await login(`mariam.gharbi@${MID}`);
  const aicha = await login(`aicha.bouazizi@${MID}`);
  const amira = await login(`amira.khelifi@${MID}`);
  const other = await login(`mariam.gharbi@${OTHER}`);
  const admin = await login("admin@ey-hr.com");

  // Who may ask
  check((await call("GET", "/api/assistant/start")).status === 401, "no sign-in: 401");
  check((await call("GET", "/api/assistant/start", null, admin)).status === 403, "platform administrator (no company): 403");

  // Whose page: Mariam on her report's page sees her; a person of another company is no one.
  const aichaKey = await keyOf(mariam, "Aicha");
  const otherKey = await keyOf(other, "Aicha");
  check(Boolean(aichaKey && otherKey && aichaKey !== otherKey), "two companies, two Aichas", `${aichaKey} / ${otherKey}`);
  const own = await call("GET", `/api/assistant/start?page=/core/people/${aichaKey}`, null, mariam);
  check(own.json?.data?.context?.name?.startsWith("Aicha") && own.json.data.context.history === true, "Mariam on Aicha's page: named, history readable");
  const foreign = await call("GET", `/api/assistant/start?page=/core/people/${otherKey}`, null, mariam);
  check(foreign.status === 200 && foreign.json?.data?.context === null, "another company's person: nobody", JSON.stringify(foreign.json?.data?.context));
  const mariamKey = await keyOf(aicha, "Mariam");
  const colleague = await call("GET", `/api/assistant/start?page=/core/people/${mariamKey}`, null, aicha);
  check(colleague.json?.data?.context && colleague.json.data.context.history === false, "Aicha on her manager's page: named, no history");

  // The company switch: only company management flips it; off, nothing is answered.
  const org = await call("GET", "/api/corehr/settings/organization", null, amira);
  const flip = async (on, token = amira) => {
    const current = await call("GET", "/api/corehr/settings/organization", null, amira);
    const r = await fetch(`${BASE}/api/corehr/settings/organization`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "If-Match": `"${current.json.data.version}"` },
      body: JSON.stringify({ workingDays: current.json.data.workingDays, country: current.json.data.country, assistantAnswers: on }),
    });
    return r.status;
  };
  check(org.json?.data?.assistantAnswers === true, "answers on by default");
  check((await flip(false, mariam)) === 403, "a manager can't turn answers off");
  check((await flip(false)) === 200, "Amira turns answers off");
  const off = await ask(mariam, "Who is on my team?");
  check(off.events.length === 1 && off.events[0].code === "off", "off: one 'off' line, no lookups", JSON.stringify(off.events));
  check((await flip(true)) === 200, "Amira turns answers back on");

  // A live answer, built from lookups run as the asker.
  const team = await ask(mariam, "Who reports to me?");
  const answer = team.events.find((e) => e.type === "answer");
  const lookups = team.events.filter((e) => e.type === "lookup" && e.state !== "running");
  check(Boolean(answer?.text), "Mariam gets an answer", answer?.text ?? JSON.stringify(team.events.at(-1)));
  check(lookups.length > 0 && lookups.every((e) => e.state !== "failed"), "its lookups ran", lookups.map((e) => `${e.kind}:${e.state}`).join(" "));
  const rows = (answer?.blocks ?? []).flatMap((b) => b.people ?? []);
  check(rows.some((r) => r.name.startsWith("Aicha")), "Aicha is in the rows", rows.map((r) => r.name).join(", "));

  // An employee asking about someone else's history: Core HR answers as if there were none (404 outside the branch),
  // so the lookup ends empty or refused and the answer shows nothing from it.
  await wait(30_000);
  const reach = await ask(aicha, "Who did Mariam Gharbi report to a year ago?");
  const history = reach.events.filter((e) => e.type === "lookup" && e.kind === "history" && e.state !== "running");
  const reachAnswer = reach.events.find((e) => e.type === "answer");
  check(history.length > 0 && history.every((e) => e.state === "refused" || e.state === "empty"), "Aicha's history lookup on Mariam reads nothing", history.map((e) => e.state).join(" ") || "no history lookup");
  check(!(reachAnswer?.blocks ?? []).some((b) => b.kind === "timeline"), "no timeline shown to Aicha", reachAnswer?.text);

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
