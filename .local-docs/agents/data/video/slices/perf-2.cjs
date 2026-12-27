// Performance, second part: "Six months later" (map 3.4), in `midyear`. Yasmine says how her goal is going and asks Ines for
// advice; Karim asks Fusion who is behind, then opens the 1:1 that is already prepared.
// Before a take: node ../demo-copy.mjs restore midyear --day <yesterday>. Scenes 5, 6 and 8 save for good; 7 asks the AI once (two requests).
// NOASK=1 stops scene 7 before Enter, for a rehearsal. The answer is kept in ask-fusion.json with the seconds each line took:
// SAVED=1 plays that one again instead of asking the AI.
// WALK=1 answers every save and every AI request itself: nothing reaches Fusion.
const { button, side, be, card, scenes } = require("../kit.cjs");
const BASE = "http://localhost:3000/", WALK = !!process.env.WALK, NIL = "00000000-0000-0000-0000-000000000000";
const MID = n => n + "@" + (process.env.MIDYEAR ?? "midyear-31") + ".tms-consult.test";
const how = { hold900: true }, hello = page => page.locator("main h1").first(), main = page => page.locator("main").first(), DARK = { theme: "dark", ...how };
const NOTE = "The design took longer than planned, but it's done. I'm building it now.", QUESTION = "Who on my team is behind on their goals?", ADVICE = "What would you change in the new website before it goes live?", TASK = "Choose the project photos for the home page";

const ANSWER = require("path").join(__dirname, "../../../.work/video/perf-2/ask-fusion.json"), fs = require("fs"), SAVED = !!process.env.SAVED;
const guard = async page => { if (!WALK) return; await page.route(/\/api\/(performance|assistant)\//, x => { const q = x.request(), u = q.url().split("/api/")[1]; if (q.method() === "GET") return x.fallback();
  console.log("  stand-in for", q.method(), u.slice(0, 90)); if (/assistant|draft|coach|suggest/.test(u)) return x.abort(); return x.fulfill({ json: { data: { id: NIL, version: 1 }, errors: [], isSuccess: true } }); }); };
const as = async (r, who, opt) => { await be(r, who, BASE, opt); if (!r.guarded) { r.guarded = true; await guard(r.page); } };
const asked = page => page.getByRole("dialog").getByRole("button", { name: /Ask for feedback/ }).first();
// The goal's panel scrolls by itself, not the page behind it.
const panelTo = async (r, el, at) => { const box = (await el.evaluateHandle(e => { let n = e.parentElement; while (n && !(n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; return n; })).asElement(); if (!box) return;
  const b = await el.boundingBox(), go = await box.evaluate((e, y) => Math.max(-e.scrollTop, Math.min(e.scrollHeight - e.clientHeight - e.scrollTop, y)), b.y + b.height / 2 - 864 * at); if (Math.abs(go) > 4) await r.scroll(box, go, 0.5 + Math.abs(go) / 700); };

module.exports = {
  theme: "light", apps: ["core", "performance"], mouse: { x: 1100, y: 560 },
  warm: [{ as: MID("yasmine.hamdi"), paths: ["/", "/performance/goals?tab=you"] }, { as: MID("karim.belhadj"), paths: ["/", "/performance/one-on-ones"] }],
  scenes: scenes([
    card("5-card", "Six months later", BASE, how),
    { name: "5-behind", plan: 24, still: 3.7, cut: true,
      async enter(r) { await as(r, MID("yasmine.hamdi"), how); await r.page.goto(BASE); await r.there(hello(r.page)); },
      async film({ page, rest, press, open, move, type, see, committed, at }) {
        await move(1100, 560, 0.02); await see("Yasmine's Home", hello(page)); await rest(0.4, "her Home"); const m = main(page), bell = page.getByRole("button", { name: /notification/i }).first();
        await press("the bell", bell, 0.4); const asks = page.getByRole("dialog").getByRole("button", { name: "Karim Belhadj asked for an update" }); await see("Karim asks how it's going", asks); await rest(0.8, "Karim asks");
        const late = m.getByText(/% expected by today/).first(); await open("Karim's card", asks, late, { fx: 0.3 }); await see("done, and expected by today", late); console.log("  HER YEAR SAYS:", (await late.innerText()).replace(/\s+/g, " ")); await rest(1.8, "behind, and by how much");
        const panel = page.getByRole("dialog").first(), step = panel.getByRole("checkbox").first(), note = panel.locator("textarea").first(), save = panel.getByRole("button", { name: "Save update" }); await press("Update progress", m.getByRole("button", { name: "Update progress" }).first(), 0.3); await save.waitFor(); await see("the goal's steps", panel.getByText("Agree on the design").first()); await rest(0.7, "the goal's steps");
        await press("Agree on the design", step, 0.3); await see("30% done", panel.getByText("30%", { exact: true }).first()); await rest(0.8, "0 to 30%"); await press("the note", note, 0.2, { fx: 0.3 }); await type(NOTE, 2.2); committed(); await press("Save update", save, 0.3); if (WALK) return;
        await note.waitFor({ state: "detached" }); await see("saved, with her note", panel.getByText(NOTE.slice(0, 40)).first()); await rest(1.6, "saved, with her note");
      } },
    { name: "6-ask-ines", plan: 17, still: 2.8,
      async enter(r) { const { page } = r; await as(r, MID("yasmine.hamdi"), how); if (WALK || !(await asked(page).count())) { await page.goto(BASE + "performance/goals?tab=you"); await main(page).locator("button", { hasText: "Launch the new website" }).first().click(); } await r.there(asked(page)); },
      async film({ page, rest, press, type, see, committed, r }) {
        const ask = asked(page), send = page.getByRole("button", { name: "Send request" }); await ask.waitFor(); await panelTo(r, ask, 0.6); await press("Ask for feedback", ask, 0.4); await send.waitFor(); const b = page.getByRole("dialog").filter({ has: send }).last();
        await press("Search colleagues", b.getByText("Search colleagues"), 0.2); await type("Ines", 0.4); const ines = page.getByRole("option", { name: /Ines Mejri/ }).first(); await ines.waitFor({ timeout: 30000 }); await press("Ines Mejri", ines, 0.4, { fx: 0.4 });
        const q = b.locator("textarea").first(); await press("the question", q, 0.2, { fx: 0.3 }); await see("Ines Mejri is asked", b.getByText("Ines Mejri").first()); await type(ADVICE, 1.8); await rest(0.4); committed(); await press("Send request", send, 0.3); if (WALK) return;
        const on = page.getByRole("dialog").getByText(/Waiting on Ines/).first(); await on.waitFor(); await panelTo(r, on, 0.6); await see("waiting on Ines", on); await rest(1.5, "waiting on Ines");
      } },
    card("7-karim", "Karim, manager", BASE, how),
    { name: "7-ask-fusion", plan: 21, still: 6.2, cut: true,
      async enter(r) {
        const { page } = r; await as(r, MID("karim.belhadj"), DARK); let n = 0; // one question, never sent twice
        if (!WALK) await page.route(/\/api\/assistant\//, x => { if (x.request().method() === "GET") return x.continue(); console.log("  asked:", x.request().url().split("/api/")[1], ++n, SAVED ? "(the kept answer)" : ""); if (n > 1) return x.abort();
          return SAVED ? x.fulfill({ contentType: "application/x-ndjson", body: JSON.parse(fs.readFileSync(ANSWER)).map(l => l.line).join("\n") + "\n" }) : x.continue(); });
        // The film is slower than the clock: the answer's lines are held, and let out when as much time has passed in the film as Fusion really took.
        await page.addInitScript(() => { const send = window.fetch; window.fetch = async (...a) => { const t0 = Date.now(), r = await send(...a); if (!/assistant\/ask$/.test(String(a[0]?.url ?? a[0]).split("?")[0]) || !r.body) return r;
          const heard = window.__heard = { lines: [], over: false }; let out; const body = new ReadableStream({ start(c) { out = c; } }), text = new TextEncoder(); window.__say = i => { if (i === null) out.close(); else out.enqueue(text.encode(heard.lines[i].line + "\n")); };
          (async () => { const read = r.body.getReader(), decode = new TextDecoder(); let left = ""; for (;;) { const { value, done } = await read.read(); if (done) break; left += decode.decode(value, { stream: true }); const l = left.split("\n"); left = l.pop(); for (const line of l) if (line.trim()) heard.lines.push({ line, at: (Date.now() - t0) / 1000 }); } if (left.trim()) heard.lines.push({ line: left, at: (Date.now() - t0) / 1000 }); heard.over = true; })();
          return new Response(body, { status: r.status, headers: r.headers }); }; });
        await page.goto(BASE); await r.there(hello(page));
      },
      async film({ page, rest, press, move, type, see, committed, there, sleep, r }) {
        await move(1100, 560, 0.02); await see("Karim's Home", hello(page)); await rest(1.2, "his Home"); const search = button(page, /Search people/).or(page.getByPlaceholder(/Search people/)).first(); await press("the search box", search, 0.3); await type(QUESTION, 1.6);
        await see("Ask Fusion", page.getByRole("option", { name: /Ask Fusion/ }).first()); await rest(0.6, "the question"); if (WALK || process.env.NOASK) return; committed(); await page.keyboard.press("Enter");
        const b = page.getByRole("region", { name: /Ask Fusion|Fusion/ }).last(); await b.waitFor(); await page.waitForFunction(() => window.__heard?.over, null, { timeout: 90000 });
        if (!SAVED) fs.writeFileSync(ANSWER, JSON.stringify(await page.evaluate(() => window.__heard.lines))); const lines = JSON.parse(fs.readFileSync(ANSWER)); console.log("  Fusion's lines:", lines.map(l => l.at.toFixed(1) + "s " + JSON.parse(l.line).type + " " + (JSON.parse(l.line).state ?? "")).join(", "));
        // Nothing of it is skipped: it thinks as long as it really did, and never so briefly that it can't be seen.
        let now = 0; for (const [i, l] of lines.entries()) { const to = Math.max(l.at, now + (i === lines.length - 1 ? 1.6 : 0.8)); await rest(to - now, "thinking " + (i + 1)); now = to; await page.evaluate(k => window.__say(k), i); } await page.evaluate(() => window.__say(null));
        const said = b.getByText(/Yasmine/).first(); await said.waitFor({ timeout: 30000 }); await rest(0.8); console.log("  answer:", (await b.innerText()).replace(/\s+/g, " ").slice(0, 900));
        await see("Yasmine, named", said); await rest(5, "the answer"); await page.keyboard.press("Escape"); await rest(0.4);
      } },
    { name: "8-one-on-one", plan: 19, still: 4.2,
      async enter(r) { await as(r, MID("karim.belhadj"), DARK); await r.page.goto(BASE); await r.there(side(r.page, /^1:1s/)); },
      async film({ page, rest, press, open, type, see, committed, rollTo }) {
        const m = main(page), go = m.getByRole("link", { name: /Open 1:1/ }).first(); await open("1:1s", side(page, /^1:1s/), go); await see("Talk to Yasmine first", m.getByText(/^Talk to/).first()); await rest(1.3, "Talk to Yasmine first");
        const add = m.getByRole("button", { name: "Add a task" }), said = m.getByText(WALK ? /The changes people asked for/ : /The design took longer than planned/).first(); await open("Open 1:1", go, m.getByText("Agenda").first(), { ready: () => said.isVisible() }); await see("her own words", said); await rest(2.2, "her late goal and her note, already there");
        await rollTo(add, 0.7); await press("Add a task", add, 0.2); const field = m.getByRole("textbox", { name: "Add a task" }), ok = m.getByRole("button", { name: "Add", exact: true }); await field.focus(); await type(TASK, 1.3); await rest(0.5); committed(); await press("Add", ok, 0.3); if (WALK) return;
        await ok.waitFor({ state: "detached" }); await see("one task for Yasmine", m.getByText(TASK).first()); await rest(2.2, "one task for Yasmine");
      } },
  ]),
};
