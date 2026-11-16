// B-147, Ask Fusion through the shell: who may ask, company isolation, the company switch, a live answer (build 1), and
// drafts checked by Core HR's own rules without writing anything, with a live drafted change (build 2), and text
// search by meaning within each asker's reach (build 2b; needs fusion-dev's embedding-model.ps1), the modules' own skills (B-502),
// Ask Fusion as a product a company has (B-503; run enable-ask-fusion.cjs first), and Core HR's text found within each
// asker's reach (B-504; proposes and cancels a move of Aicha, and puts her About back).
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

// The AI provider's free tier allows a few questions a minute: an "aiBusy" answer waits a minute and asks once more.
async function ask(token, question, page = "/", again = true) {
  const r = await fetch(`${BASE}/api/assistant/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "Accept-Language": "en" },
    body: JSON.stringify({ question, page, history: [] }),
  });
  const text = await r.text();
  const events = r.ok ? text.split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
  if (again && events.length === 1 && events[0].code === "aiBusy") {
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

  // B-503, a company has it: the platform administrator turns Ask Fusion off for the other company; its people are
  // refused from their next session, Mid-year's aren't touched, and turning it back on restores it.
  const listed = await call("GET", `/api/identity/platform-admin/tenants?search=${encodeURIComponent("Planning")}&pageSize=50`, null, admin);
  const planning = listed.json?.data?.rows?.find((row) => row.name.includes("Planning"));
  const products = `/api/identity/platform-admin/tenants/${planning?.tenantId}/products/Assistant`;
  check(planning?.modules?.includes("Assistant"), "the other company has Ask Fusion (enable-ask-fusion.cjs)", planning?.modules?.join(", "));
  check((await call("DELETE", products, null, amira)).status === 403, "a company administrator can't switch products");
  check((await call("DELETE", products, null, admin)).status === 200, "the platform administrator turns it off for the other company");
  const without = await login(`mariam.gharbi@${OTHER}`);
  check((await call("GET", "/api/assistant/start", null, without)).status === 403, "without it: start 403");
  check((await call("POST", "/api/assistant/ask", { question: "Who reports to me?", page: "/", history: [] }, without)).status === 403, "without it: ask 403");
  check((await call("GET", "/api/corehr/assistant/skills", null, without)).status === 403, "without it: Core HR's skills 403, even called directly");
  check((await call("POST", "/api/performance/assistant/skills/goals", { arguments: {} }, without)).status === 403, "without it: Performance's skills 403");
  check((await call("GET", "/api/assistant/start", null, mariam)).status === 200, "Mid-year still has it");
  check((await call("POST", products, null, admin)).status === 200, "turned back on");
  check((await call("GET", "/api/assistant/start", null, await login(`mariam.gharbi@${OTHER}`))).status === 200, "with it again: start 200");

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

  // B-502, the plug: each module serves its own skills to the signed-in asker, and a skill reaches no further than the
  // asker's own calls (another company's person is nobody; an employee can't read their manager's history).
  check((await call("GET", "/api/corehr/assistant/skills")).status === 401, "skills without sign-in: 401");
  const adminSkills = (await call("GET", "/api/corehr/assistant/skills", null, admin)).status;
  check(adminSkills === 400 || adminSkills === 403, "skills for the platform administrator (no company): refused", adminSkills);
  const coreSkills = (await call("GET", "/api/corehr/assistant/skills", null, mariam)).json?.data?.skills?.map((s) => s.name) ?? [];
  const perfSkills = (await call("GET", "/api/performance/assistant/skills", null, aicha)).json?.data?.skills?.map((s) => s.name) ?? [];
  check(coreSkills.includes("find_people") && coreSkills.includes("draft_manager_change") && perfSkills.includes("search_text"), "Core HR and Performance each list their skills", `${coreSkills.length} + ${perfSkills.length}`);
  const run = async (token, prefix, name, args) => call("POST", `/api/${prefix}/assistant/skills/${name}`, { arguments: args }, token);
  const otherPerson = await run(mariam, "corehr", "person", { employee_key: otherKey });
  check(otherPerson.status === 200 && otherPerson.json?.data?.state === "empty", "a skill run on another company's person: nobody", otherPerson.json?.data?.state);
  const managerHistory = await run(aicha, "corehr", "job_history", { employee_key: mariamKey });
  check(["refused", "empty"].includes(managerHistory.json?.data?.state) && !managerHistory.json?.data?.model, "Aicha's skill can't read her manager's history", managerHistory.json?.data?.state);
  const ownTeam = await run(mariam, "corehr", "my_team", {});
  check(ownTeam.json?.data?.people?.some((p) => p.name.startsWith("Aicha")), "Mariam's team skill lists Aicha");

  // Build 2, drafts: Core HR's propose rules, rolled back. Nothing is confirmed here, so nothing changes.
  const amiraKey = await keyOf(mariam, "Amira");
  const amiraId = (await call("GET", `/api/corehr/employees/people/${amiraKey}`, null, mariam)).json?.data?.identity?.employeeId;
  const day = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const move = { job: { effectiveDate: day, managerEmployeeId: amiraId }, throughAssistant: true };
  const pendingBefore = (await call("GET", "/api/corehr/changes/requests", null, mariam)).json?.data?.length ?? 0;
  const checked = await call("POST", `/api/corehr/changes/people/${aichaKey}/check`, move, mariam);
  check(checked.status === 200 && Array.isArray(checked.json?.data?.approval), "Mariam checks moving Aicha to Amira", `${checked.status} ${JSON.stringify(checked.json?.data?.approval ?? checked.json?.errors)}`);
  check(((await call("GET", "/api/corehr/changes/requests", null, mariam)).json?.data?.length ?? 0) === pendingBefore, "the check writes no request");
  check((await call("POST", `/api/corehr/changes/people/${aichaKey}/check`, move, aicha)).status === 403, "an employee can't check changes");
  check((await call("POST", `/api/corehr/changes/people/${mariamKey}/check`, move, mariam)).status === 403, "Mariam can't check a change to herself");
  check((await call("POST", `/api/corehr/changes/people/${otherKey}/check`, move, mariam)).status === 404, "another company's person: not found");

  await wait(30_000);
  const drafted = await ask(mariam, `Move Aicha Bouazizi to Amira Khelifi's team from ${day}`);
  const draftAnswer = drafted.events.find((e) => e.type === "answer");
  const draft = (draftAnswer?.blocks ?? []).find((b) => b.kind === "change");
  check(Boolean(draft), "Mariam gets a drafted change", draftAnswer?.text ?? JSON.stringify(drafted.events.at(-1)));
  const item = draft?.items?.find((i) => i.person.name.startsWith("Aicha"));
  check(item && item.state !== "refused" && item.request?.throughAssistant === true && item.request.job.managerEmployeeId === amiraId, "Aicha is checked and ready to confirm", JSON.stringify(item?.state));
  check(((await call("GET", "/api/corehr/changes/requests", null, mariam)).json?.data?.length ?? 0) === pendingBefore, "drafting writes nothing");

  // Build 2b, text search: only what Performance lets each asker read; 1:1 topics only from their own 1:1s; never
  // another company's text.
  const search = async (token, q) => call("GET", `/api/performance/search/text?q=${encodeURIComponent(q)}`, null, token);
  check((await search(null, "workload")).status === 401, "text search without sign-in: 401");
  const seriesOf = async (token) => {
    const r = (await call("GET", "/api/performance/one-on-ones", null, token)).json?.data;
    return new Set([r?.withManager?.seriesId, ...(r?.reports ?? []).map((x) => x.seriesId)].filter(Boolean));
  };
  const idsOf = new Map();
  for (const [name, token] of [["Mariam", mariam], ["Aicha", aicha], ["Amira", amira], ["the other company's Mariam", other]]) {
    const found = await search(token, "workload and stress");
    const hits = found.json?.data?.hits ?? [];
    idsOf.set(name, new Set(hits.map((h) => h.id)));
    const own = await seriesOf(token);
    const outside = hits.filter((h) => (h.kind === "agenda" || h.kind === "note") && !own.has(h.seriesId));
    check(found.status === 200 && found.json.data.available === true && outside.length === 0, `${name}: 1:1 hits only from their own 1:1s`, `${hits.length} hits, ${outside.length} outside`);
  }
  check(idsOf.get("Mariam").size > 0, "Mariam finds what was said about workload");
  check([...idsOf.get("the other company's Mariam")].every((id) => !idsOf.get("Mariam").has(id) && !idsOf.get("Aicha").has(id)), "the other company finds none of Mid-year's text");

  await wait(30_000);
  const said = await ask(aicha, "What did we say about workload in my 1:1s?");
  const saidAnswer = said.events.find((e) => e.type === "answer");
  const texts = said.events.filter((e) => e.type === "lookup" && e.kind === "texts" && e.state !== "running");
  check(texts.length > 0 && texts.every((e) => e.state === "done"), "Aicha's question searches text", texts.map((e) => e.state).join(" ") || "no text lookup");
  check((saidAnswer?.blocks ?? []).some((b) => b.kind === "quotes"), "and shows quotes", saidAnswer?.text ?? JSON.stringify(said.events.at(-1)));

  // B-504, Core HR's text: Aicha writes in her About that she'd like to relocate; Mariam, her manager, proposes moving
  // her to Amira's team with a note on why. Mariam and Amira (HR) find the note, Aicha finds her About but not the note,
  // the other company finds neither. Both are put back at the end.
  const coreSearch = async (token, q) => call("GET", `/api/corehr/search/text?q=${encodeURIComponent(q)}`, null, token);
  check((await coreSearch(null, "relocation")).status === 401, "Core HR text search without sign-in: 401");
  const noCompany = (await coreSearch(admin, "relocation")).status;
  check(noCompany === 400 || noCompany === 403, "Core HR text search for the platform administrator: refused", String(noCompany));
  const aboutBefore = (await call("GET", `/api/corehr/employees/people/${aichaKey}`, null, aicha)).json?.data?.identity?.about ?? null;
  const wrote = await call("PUT", `/api/corehr/employees/people/${aichaKey}/about`, { about: "I would love to relocate to the Sousse office next year." }, aicha);
  check(wrote.status === 200, "Aicha writes her About", String(wrote.status));
  const later = new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10);
  const proposed = await call("POST", `/api/corehr/changes/people/${aichaKey}/propose`, {
    job: { effectiveDate: later, managerEmployeeId: amiraId, note: "Relocating to the Sousse office, so she joins Amira's team there." },
    description: "Move Aicha to Amira's team",
  }, mariam);
  const changeId = proposed.json?.data?.change?.id;
  const requestId = proposed.json?.data?.request?.id;
  check(proposed.status === 200 && Boolean(changeId || requestId), "Mariam proposes the move with a note", `${proposed.status} ${changeId ? "change" : requestId ? "request" : ""}`);
  const noteId = changeId ?? requestId;
  try {
    const found = {};
    for (const [name, token] of [["Mariam", mariam], ["Amira", amira], ["Aicha", aicha], ["the other company's Mariam", other]]) {
      const r = await coreSearch(token, "moving to another city");
      found[name] = new Set((r.json?.data?.hits ?? []).map((h) => h.id));
      check(r.status === 200 && r.json.data.available === true, `${name}: Core HR text search answers`, String(r.status));
    }
    check(found.Mariam.has(noteId), "Mariam (the manager who asked) finds the note");
    check(found.Amira.has(noteId), "Amira (HR) finds the note");
    check(!found.Aicha.has(noteId), "Aicha (an employee) doesn't find the note on her own change");
    const aichaId = (await call("GET", `/api/corehr/employees/people/${aichaKey}`, null, mariam)).json?.data?.identity?.employeeId;
    check(found.Aicha.has(aichaId) && found.Mariam.has(aichaId), "everyone who opens profiles finds Aicha's About");
    check(![...found["the other company's Mariam"]].some((id) => id === noteId || id === aichaId), "the other company finds neither");

    await wait(30_000);
    const asked = await ask(mariam, "Who mentioned relocating?");
    const askedAnswer = asked.events.find((e) => e.type === "answer");
    const quotes = (askedAnswer?.blocks ?? []).filter((b) => b.kind === "quotes").flatMap((b) => b.quotes);
    check(quotes.some((q) => ["about", "change", "request"].includes(q.kind)), "Mariam's question quotes Core HR's text", askedAnswer?.text ?? JSON.stringify(asked.events.at(-1)));
  } finally {
    if (changeId) check((await call("POST", `/api/corehr/employees/people/changes/${changeId}/cancel`, null, amira)).status === 204, "the move is cancelled");
    if (requestId) check((await call("POST", `/api/corehr/changes/requests/${requestId}/withdraw`, null, mariam)).status === 200, "the request is withdrawn");
    check((await call("PUT", `/api/corehr/employees/people/${aichaKey}/about`, { about: aboutBefore }, aicha)).status === 200, "Aicha's About is put back");
  }

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
