// Performance, first part: "First year on Fusion" (map 3.1 to 3.3). Nadia, HR, launches the year and Karim writes his team's
// goal, both in `fresh`; then, in `planning`, Yasmine writes her plan and Karim approves it.
// Before a take: node ../demo-copy.mjs restore fresh, and restore planning. The launch, the goal, the plan and the approval
// can't be taken back except by those. WALK=1 answers every save and every AI request itself: nothing reaches Fusion.
const { button, tab, side, box, be, card, scenes } = require("../kit.cjs");
const BASE = "http://localhost:3000/", WALK = !!process.env.WALK, NIL = "00000000-0000-0000-0000-000000000000";
const FRESH = n => n + "@" + (process.env.FRESH ?? "fresh-16") + ".tms-consult.test", PLAN = n => n + "@" + (process.env.PLANNING ?? "planning-22") + ".tms-consult.test";
const how = { hold900: true }, hello = page => page.locator("main h1").first(), main = page => page.locator("main").first(), DARK = { theme: "dark", ...how };
const IDEAS = require("path").join(__dirname, "../../../.work/video/slice-6/yasmine-ideas.json"), HERS = WALK ? "Nour" : "Yasmine";

// A walk: what would be saved gets a made-up answer, and is named in the log. Questions to Fusion's AI are never sent.
const guard = async page => { if (!WALK) return; await page.route(/\/api\/(performance|assistant)\//, x => { const q = x.request(), u = q.url().split("/api/")[1]; if (q.method() === "GET") return x.fallback();
  console.log("  stand-in for", q.method(), u.slice(0, 90)); if (/assistant|draft|coach|suggest/.test(u)) return x.abort(); return x.fulfill({ json: { data: { id: NIL, version: 1, people: 248, node: { id: NIL, version: 1 } }, errors: [], isSuccess: true } }); }); };
// The first scene to use a page guards it; the page is the same for the whole run.
const as = async (r, who, opt) => { await be(r, who, BASE, opt); if (!r.r?.guarded && !r.guarded) { r.guarded = true; await guard(r.page); } };
const link = (page, name) => main(page).getByRole("link", { name }).or(main(page).getByRole("button", { name })).first();
// The faces come after the page, and only then stand in for the initials: whole once there are some and no more arrive.
const faces = page => { let had = 0, same = 0; return async () => { const n = await page.locator("main img").count(); same = n > 5 && n === had ? same + 1 : 0; had = n; return same >= 5; }; };
const fill = async (page, type, rows) => { for (const [label, text, sec] of rows) { await page.getByLabel(label, { exact: true }).focus(); await type(text, sec); } };

module.exports = {
  theme: "light", apps: ["core", "performance"], mouse: { x: 1100, y: 560 },
  warm: [{ as: FRESH("nadia.ferjani"), paths: ["/", "/performance/year/setup", "/performance/year/setup?step=who", "/performance/year/setup?step=goals", "/performance/year/setup?step=launch"] }, { as: FRESH("karim.belhadj"), paths: ["/", "/performance/goals?tab=unit"] },
    { as: PLAN("yasmine.hamdi"), paths: ["/"] }, { as: PLAN("karim.belhadj"), paths: ["/", "/performance/goals?tab=unit"] }].filter(w => !process.argv.includes("3-plan") || w.as.includes("planning")), // Yasmine's Goals page asks the AI: never opened here
  scenes: scenes([
    card("0-card", "First year on Fusion", BASE, how),
    { name: "1-launch", plan: 56, still: 4.2, cut: true,
      async enter(r) {
        const { page } = r; await as(r, FRESH("nadia.ferjani"), how);
        // The wait before the launch's own moment follows the slowed clock, so the wave of faces is seen.
        await page.addInitScript(() => { const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 700 && window.__k ? ms / window.__k : ms, ...a); });
        await page.goto(BASE); await r.there(hello(page)); await link(page, /Set up your first year/).waitFor();
      },
      async film({ page, rate, rest, at, press, open, move, type, see, committed, r }) {
        await move(1100, 560, 0.02); await see("Nadia's Home", hello(page)); await rest(1.3, "her Home");
        const who = button(page, "Next: Who's in"); await open("Set up your first year", link(page, /Set up your first year/), who); await see("when the year runs", page.getByText(/When does FY\d+ run\?/).first()); await rest(1.2, "Fusion's dates");
        const find = page.getByPlaceholder("Find someone"), next = button(page, "Next: Company goals"); await open("Next: Who's in", who, find, { ready: faces(page) }); await see("249 take part", page.getByText("249", { exact: true }).first()); await rest(0.7, "everyone takes part");
        // Nizar is at a client this year.
        await press("the search", find, 0.2); await type("Nizar", 0.5); const nizar = page.getByRole("option", { name: /Nizar Hammami/ }).first(); await nizar.waitFor(); await press("Nizar Hammami", nizar, 0.6);
        await press("Leave Nizar out", button(page, "Leave Nizar out"), 0.2); await see("248 take part", page.getByText("248", { exact: true }).first()); await rest(1.1, "one person less");
        const own = button(page, "Write your own").first(), add = button(page, /^Add to FY/); await open("Next: Company goals", next, own); await rest(0.8, "ideas to start from");
        const idea = main(page).getByText("Keep every site safe").first().locator("xpath=ancestor::*[.//button][1]").getByRole("button", { name: "Use it" }); await press("Use it", idea, 0.8); await add.waitFor(); await press("Add to FY2027", add, 1);
        await press("Write your own", own, 0.4); await page.getByRole("radio", { name: /A number/, checked: true }).waitFor(); await page.locator("#company-goal-title").focus(); await type("Win 20 new clients", 0.9); await fill(page, type, [["Today", "0", 0.1], ["Target", "20", 0.2], ["What's counted", "new clients", 0.5]]);
        const owner = button(page, "Choose an owner").or(page.getByRole("combobox", { name: "Choose an owner" })).first(); await press("Choose an owner", owner, 0.2); await page.getByPlaceholder("Find someone").last().focus(); await type("Rym", 0.25); const rym = page.getByRole("option", { name: /Rym Bouslama/ }).first(); await rym.waitFor(); await press("Rym Bouslama", rym, 0.4, { fx: 0.4 });
        await see("20 new clients, Rym's goal", page.getByText("new clients, from 0").first()); await press("Add to FY2027", add, 0.2); await see("Win 20 new clients, beside the first", page.getByText("Win 20 new clients").first()); await rest(1.3, "the company's goals");
        const hold = page.getByRole("button", { name: /^Hold to launch for \d+ people/ }); await open("Next: Launch", button(page, /^Next: Launch for/), hold, { ready: () => hold.isEnabled() }); await see("248 people take part", page.getByText(/people take part/).first()); await rest(0.9, "ready");
        await at(hold); await rest(0.2); await page.evaluate(k => { window.__k = k; }, rate); committed(); const b = await hold.boundingBox(); r.mark("click", { on: "Hold to launch", x: b.x + b.width / 2, y: b.y + b.height / 2 }); await page.mouse.down();
        const live = page.getByRole("dialog").getByText(/FY\d+ is live/); for (const t = Date.now(); !(await live.isVisible().catch(() => false));) { await rest(0.1); if (Date.now() - t > 60000) throw new Error("the year didn't launch"); }
        await page.mouse.up(); await rest(0.9); await see("they are told", page.getByText(/people and their managers/).first()); await rest(1.8, "the year is live");
      } },
    card("2-karim", "Karim, manager", BASE, how),
    { name: "2-team-goal", plan: 20, still: 4.2, cut: true,
      async enter(r) { await as(r, FRESH("karim.belhadj"), DARK); await r.page.goto(BASE); await r.there(hello(r.page)); if (!WALK) await link(r.page, "Write the team's goal").waitFor(); },
      async film({ page, rest, press, open, move, type, see, committed, roll }) {
        await move(1100, 560, 0.02); await see("Karim's Home", hello(page)); await rest(1.3, "his Home"); const m = main(page), go = link(page, "Write the team's goal"); if (WALK && !(await go.count())) return console.log("  WALK: the team goal needs a launched year"); 
        const goal = m.getByRole("textbox", { name: "The goal" }).or(m.locator("textarea")).first(), under = m.locator("button", { hasText: "Rym Bouslama" }).first(); await open("Write the team's goal", go, goal, { ready: () => under.isVisible() }); await see("Under which company goal?", m.getByText("Under which company goal?")); await rest(0.8, "the company's goals");
        await press("Win 20 new clients", under, 0.3, { fx: 0.6 }); await goal.focus(); await type("Double the requests from our website", 1.3); await fill(page, type, [["Today", "50", 0.15], ["Target", "100", 0.2], ["What's counted", "requests a month", 0.6]]);
        await see("as the team sees it", m.getByText(/requests a month, from 50/).first()); await rest(1.2, "as the team sees it"); committed(); await press("Publish to your team", button(page, "Publish to your team"), 0.2); if (WALK) return;
        await goal.waitFor({ state: "detached" }); await see("the team's goal, published", m.getByText("Double the requests from our website").first()); await rest(1.8, "published");
      } },
    card("3-yasmine", "Yasmine, software engineer", BASE, how),
    { name: "3-plan", plan: 30, still: 4.2, cut: true,
      async enter(r) {
        const { page } = r; await as(r, PLAN("yasmine.hamdi"), how);
        // The ideas Fusion's AI gave her on 25 December, kept word for word: opening Goals asks for them again.
        // They come when the film says so, after the wait for them has been seen.
        const come = new Promise(ok => { r.ideas = ok; }); await page.route(/objective-coach\/starters$/, async x => { await come; await x.fulfill({ contentType: "application/json", path: IDEAS }); }); await page.goto(BASE); await r.there(link(page, "Write your plan"));
      },
      async film({ page, rest, press, open, move, see, committed, rollTo, roll, cut, at, r }) {
        await move(1100, 560, 0.02); await see("Yasmine's Home", hello(page)); await rest(1.3, "her Home"); const m = main(page), gap = button(page, "Add your first goal toward Karim's");
        await open("Write your plan", link(page, "Write your plan"), gap, { ready: () => page.getByText("25% left to give").isVisible() }); await rest(1.2, "her two goals, and a gap"); await press("the gap under Karim's goal", gap, 0.3, { fx: 0.35 }); await rest(2.4, "Fusion looks for ideas"); r.ideas();
        await m.getByText("Launch the new website").first().waitFor(); await see("the idea", m.getByText("Launch the new website").first()); await rest(1, "three ideas"); await press("Use it", button(page, "Use it").first(), 0.5); const add = button(page, "Add to your plan"); await add.waitFor(); await rollTo(add, 0.82); await see("the idea's three steps", page.getByRole("textbox", { name: "Milestone 2" })); await rest(1.2, "its three steps");
        committed(); await press("Add to your plan", add, 0.4); if (WALK) return; await add.waitFor({ state: "detached" }); const send = button(page, "Send to Karim"); await send.waitFor(); for (const t = Date.now(); !(await send.isEnabled()) && Date.now() - t < 30000;) await rest(0.05); await roll(-2000); await see("the goal in her plan", m.getByText("Launch the new website").first()); await rest(1.1, "her plan is whole");
        await press("Send to Karim", send, 0.2); await see("sent to Karim", m.getByText(/^With Karim/).first()); await rest(1.8, "Karim has it");
      } },
    card("4-karim", "Karim, manager", BASE, how),
    { name: "4-approve", plan: 22, still: 4.2, cut: true,
      async enter(r) { await as(r, PLAN("karim.belhadj"), DARK); await r.page.goto(BASE); await r.there(button(r.page, "See " + HERS + "'s plan")); },
      async film({ page, rest, press, open, move, see, committed, rollTo, at }) {
        await move(1100, 560, 0.02); await see("Karim's Home", hello(page)); await rest(1.2, "his Home"); const m = main(page), his = button(page, "See " + HERS + "'s plan"), panel = page.getByRole("dialog"), yes = panel.getByRole("button", { name: "Approve" });
        await rollTo(his, 0.6); await open("her plan", his, yes, { fx: 0.6, ready: () => panel.getByText("Double the requests from our website").first().isVisible() }); await rest(1.3, "her goal, under his"); committed(); await press("Approve", yes, 0.3); if (WALK) return;
        await see("approved", panel.getByText(/approved/i).first()); await rest(1.2, "approved"); await page.keyboard.press("Escape"); await panel.waitFor({ state: "detached" }); await rest(0.3);
        const team = link(page, /Your team's goals/); await rollTo(team, 0.5); const hers = m.locator("a,button,li").filter({ hasText: /Yasmine Hamdi/ }).last(); await open("Your team's goals", team, hers); await see("the team under his goal", m.getByText("Double the requests from our website").first()); await rollTo(hers, 0.7); await rest(2, "his team, lined up behind one goal");
      } },
  ]),
};
