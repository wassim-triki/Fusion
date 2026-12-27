// Core HR, second part: "A promotion" (map 2.1 to 2.3), in the `fresh` demo copy. Karim, the manager, moves Oussama with a
// drag and a sentence; Nadia, HR, approves; the company's plan; his profile on 1 February, then back to today.
// Before a new take: node ../demo-copy.mjs restore fresh. Scene 2 asks the AI once and sends the request, scene 4 approves it.
// REHEARSE=1 uses a stand-in for the AI and stops before Send and before Approve (scene 5 then looks at Salma's move).
const { button, tab, side, box, be, card, scenes } = require("../kit.cjs");
const BASE = "http://localhost:3000/", at = n => n + "@" + (process.env.FRESH ?? "fresh-16") + ".tms-consult.test", TRY = !!process.env.REHEARSE;
const him = (page, name) => page.locator("[data-oc-id]").filter({ hasText: name }).first(), hello = page => page.locator("main h1").first();
const how = { hold900: true, whole: true }, karim = r => be(r, at("karim.belhadj"), BASE, { theme: "dark", ...how }), nadia = r => be(r, at("nadia.ferjani"), BASE, how);
const SENTENCE = "Promoted to Senior Software Engineer from 1 February";
const WHO = TRY ? "Salma" : "Oussama", FULL = TRY ? "Salma Daoud" : "Oussama Gharbi", DAY = TRY ? /18 Jan(uary)? 2027/ : /1 Feb(ruary)? 2027/;

// The AI is asked once at most; a rehearsal gets an answer made of the company's own job and reason.
async function oneAsk(page) {
  const seen = []; if (TRY) page.on("response", x => /json/.test(x.headers()["content-type"] ?? "") && x.json().then(j => seen.push(j), () => {}));
  const find = (o, ok) => { if (!o || typeof o !== "object") return null; if (ok(o)) return o; for (const v of Object.values(o)) { const f = find(v, ok); if (f) return f; } return null; };
  const standIn = () => { const job = find(seen, o => o.title === "Senior Software Engineer" && o.id), why = find(seen, o => o.label === "Promotion" && o.id);
    return { json: { data: { kind: "job", date: "2027-02-01", jobId: job?.id, jobTitle: job?.title, jobLevel: "Senior", missingJob: null, orgUnitId: null, orgUnitName: null, placeId: null, placeName: null, reasonId: why?.id, reason: why?.label, understood: true, usedAi: true }, errors: [], isSuccess: true } }; };
  let asked = 0; await page.route(/\/draft(\?|$)/, x => { if (x.request().method() !== "POST") return x.continue(); if (TRY) return x.fulfill(standIn()); // Fusion also asks when typing pauses, and filming slows the keys: only the finished sentence goes out, the halves wait unanswered.
    if (!(x.request().postData() ?? "").includes(SENTENCE)) return; console.log("  AI asked", ++asked); return asked > 1 ? x.abort() : x.continue(); });
}

module.exports = {
  theme: "light", apps: ["core"], mouse: { x: 1100, y: 560 },
  warm: [{ as: at("karim.belhadj"), paths: ["/", "/core/organization?view=people"] }, { as: at("nadia.ferjani"), paths: ["/", "/core/people", "/core/people/E-36670FAFE6114EE5B7761EC2944EC111", "/core/organization?view=people"] }],
  scenes: scenes([
    card("1-later", "Once people have joined", BASE, how),
    { name: "2-change", plan: 23, cut: true,
      async enter(r) { await karim(r); await oneAsk(r.page); await r.page.evaluate(() => localStorage.setItem("fusion.nav.collapsed", "1")); await r.page.goto(BASE); await r.there(hello(r.page)); await r.page.getByText("Oussama").first().waitFor(); },
      async film({ page, rest, at, press, open, cut, move, click, type, see, says, committed, sleep, fly }) {
        await see("Karim's Home", hello(page)); await move(1100, 560, 0.02); await rest(1.2, "his Home");
        // The search finds Oussama; its own org chart button opens the whole company, which flies to them there. Then Around you.
        const search = button(page, /Search people/).or(page.getByPlaceholder(/Search people/)).first(); await press("the search box", search, 0.3); await type("Oussama", 0.6); await rest(0.5);
        const found = page.locator("[role=option]").filter({ hasText: "Oussama Gharbi" }).first(); await see("Oussama, found", found); await rest(0.4);
        await open("Show in the org chart", found.getByRole("button", { name: /org chart/i }).or(found.getByRole("link", { name: /org chart/i })).first(), him(page, "Hédi Ben Ammar")); await rest(1.1, "the whole company"); await fly(1.7); await see("Oussama, in the company", page.locator(".oc-face.oc-found")); await rest(0.9, "Oussama, in the company");
        await press("Around you", tab(page, "Around you"), 1.1, { sec: 0.95 });
        const oussama = page.locator("[data-oc-drag]").filter({ hasText: "Oussama Gharbi" }).first(), fatma = him(page, "Fatma Dhieb"); await see("Oussama", oussama); await see("Fatma", fatma); await rest(0.8, "Oussama, in the team");
        // Karim keeps the menu folded, so Fatma's whole card fits; the drop is high on it, with his face whole and clear of "Move here".
        const whole = await fatma.boundingBox(); if (whole.x + whole.width > 1526) throw new Error("Fatma's card is cut off, right edge at " + Math.round(whole.x + whole.width));
        await at(oussama, { fx: 0.55 }); await page.mouse.down(); await rest(0.15); const f = await box(fatma, 0.6, 0.2); await move(f.x, f.y, 1.4); await see("Move here", page.getByText("Move here").first()); await rest(0.6, "onto Fatma's team"); if (process.env.DROP) await page.screenshot({ path: process.env.DROP }); await page.mouse.up(); await rest(0.9);
        const say = page.locator("#change-say"), send = button(page, "Send for approval"); await see("the change", say); await press("the sentence", say, 0.2, { fx: 0.3 }); await type(SENTENCE, 2.4); await rest(0.3); await page.keyboard.press("Enter");
        for (const t = Date.now(); !(await send.isVisible().catch(() => false));) { await rest(0.1); if (Date.now() - t > 60000) throw new Error("the sentence wasn't read"); }
        const says1 = await say.evaluate(e => { let p = e; while (p.parentElement.getBoundingClientRect().width < 700) p = p.parentElement; return p.innerText.replace(/\s+/g, " "); }); console.log("  THE PANEL SAYS:", says1);
        if (!/Waits for/.test(says1) || !/1 Feb/.test(says1) || !/Senior Software Engineer/.test(says1)) throw new Error("not the change we planned");
        await at(page.getByText("Senior Software Engineer", { exact: true }).last(), { fx: 0.5, fy: 1.6 }); await rest(0.9, "the job, the date and the reason, filled in");
        await at(send); await rest(0.4, "Send for approval"); if (TRY) return; await says(true); committed(); await click("Send for approval", 0.3); await say.waitFor({ state: "detached" }); await rest(1.6, "sent to HR");
      } },
    card("3-nadia", "Nadia, HR", BASE, how),
    { name: "4-approve", plan: 6.5, cut: true,
      async enter(r) { await nadia(r); await r.page.goto(BASE); await r.there(hello(r.page)); },
      async film({ page, rest, at, move, click, see, says, committed, press, open }) {
        await move(1250, 700, 0.02); await see("Nadia's Home", hello(page)); await rest(1.3, "her Home"); const ok = button(page, "Approve").first();
        if (!TRY) { await see("Karim's request", page.getByText("Requested by Karim Belhadj").first()); await at(ok, { sec: 0.95 }); await rest(1.3, "Karim's request, first"); await says(true); committed(); await click("Approve", 0.3); const said = page.locator("[data-sonner-toast]").first(); await said.waitFor(); await rest(2.1, "approved"); await says(false); }
      } },
    { name: "5-plan", plan: 21,
      async enter(r) { await nadia(r); await r.page.goto(BASE); await r.there(side(r.page, "Organization")); },
      async film({ page, rest, at, click, press, open, see, sleep }) {
        await open("Organization", side(page, "Organization"), him(page, "Hédi Ben Ammar"), { sec: 0.95 }); await rest(1, "the company today");
        // Replay: each of its steps goes when the last one is drawn (kit.cjs, __steps), then the company is back to today.
        const play = button(page, "Replay").first(); await at(play); await page.evaluate(() => { window.__steps = []; }); await click("Replay", 0.1);
        let n = 0; for (let idle = 0; idle < 12;) { const f = await page.evaluate(() => { const f = window.__steps.shift(); if (f) f(); return !!f; }); if (f) { n++; idle = 0; await rest(0.16); } else if (await button(page, "Stop").count()) { idle++; await sleep(100); } else break; }
        console.log("  Replay took", n, "steps"); await page.evaluate(() => { window.__steps = null; }); await rest(1.2, "from the first person to today");
        const then = page.getByRole("link", { name: new RegExp("^See " + WHO + " on") }).first(), old = page.getByRole("heading", { name: FULL }).first(); await press("Plan", tab(page, /^Plan/), 0.8, { sec: 0.95 }); await see("the move that's coming", then); await rest(2.1, "everything that is coming");
        await open("See him on that day", then, page.getByText(DAY).first(), { sec: 0.95, ready: async () => /asOf=/.test(page.url()) && await old.isVisible() }); if (!TRY) await see("his new manager", page.getByText("Fatma Dhieb").first()); await rest(2.6, "his profile on 1 February, with his new manager");
        const today = button(page, "Today"); await open("Today", today, old, { sec: 0.95, ready: async () => !/asOf=/.test(page.url()) && !(await today.isVisible()) }); await rest(2.4, "back to today");
      } },
  ]),
};
