// Slice 6: the first year (map 3.1 to 3.4). Nadia Ferjani, HR, launches it and Karim Belhadj, the manager, writes his team's goal,
// both in `fresh` right after slice 5. The rest is in `planning` and `midyear` (choreography.md in the slice's folder).
// Off camera, before scene 1: the dates kept as a draft with nobody left out (a draft with someone left out by name can no longer be saved or launched: a Fusion fault, 25 Dec). The launch can't be
// taken back except by `demo-copy.mjs restore fresh`. REHEARSE=1 answers the save and the launch itself: nothing reaches Fusion.
const { BASE, calm, be, scene, button } = require("./slice-5.cjs").help, FRESH = n => n + "@" + (process.env.FRESH ?? "fresh-16") + ".tms-consult.test", NADIA = FRESH("nadia.ferjani"), KARIM = FRESH("karim.belhadj");
const SETUP = BASE + "performance/year/setup";
const PLAN = n => n + "@" + (process.env.PLANNING ?? "planning-22") + ".tms-consult.test", YASMINE = PLAN("yasmine.hamdi"), KARIM2 = PLAN("karim.belhadj");
const MID = n => n + "@" + (process.env.MIDYEAR ?? "midyear-31") + ".tms-consult.test", YASMINE3 = MID("yasmine.hamdi"), KARIM3 = MID("karim.belhadj"), NOTE = "The design took longer than planned, but it's done. I'm building it now.", QUESTION = "Who on my team is behind on their goals?";
const ONE = BASE + "performance/one-on-ones", again = r => r.page.evaluate(k => window.__pace?.(k), r.rate);
const pretend = r => r.page.route(/\/api\/performance\//, x => x.request().method() === "GET" ? x.fallback() : (console.log("  stand-in for", x.request().method(), x.request().url().split("/api/")[1]), x.fulfill({ json: { data: { id: "00000000-0000-0000-0000-000000000000", version: 1 }, errors: [], isSuccess: true } })));
const title = (name, words, who) => ({ name, plan: 2,
  async film({ page, cam, glide, see }) { const d = page.locator("#card p"); await cam(null, 1, 0.02); await see(words, d); await page.evaluate(() => { document.documentElement.style.cursor = "none"; }); await glide(words, { x: 768, y: 432 }, 1.06, 1.9); },
  async enter(r) {
    await be(r, who ?? r.who ?? NADIA); await r.there(r.page.locator("main h1").first());
    await r.page.evaluate(w => { const d = document.createElement("div"); d.id = "card"; d.style.cssText = "position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:var(--background)"; d.innerHTML = `<p class="font-editorial" style="font-size:64px;color:var(--foreground)">${w}</p>`; document.body.append(d); }, words);
    await r.page.mouse.move(1535, 863);
  } });

const IDEAS = require("path").join(__dirname, "../../../.work/video/slice-6/yasmine-ideas.json"), WHO = process.env.REHEARSE ? "Nour" : "Yasmine";

module.exports = {
  title: (...a) => scene(title(...a)),
  theme: "light", apps: ["core", "performance"], mouse: { x: 1535, y: 863 },
  warm: [{ as: NADIA, paths: ["/", "/performance/year/setup", "/performance/year/setup?step=goals", "/performance/year/setup?step=launch"] }, { as: KARIM, paths: ["/", "/performance/goals?tab=unit"] }],
  scenes: [
    title("0-card", "First year on Fusion"),
    { name: "1-launch", plan: 15,
      async enter(r) {
        const { page } = r; await be(r, NADIA);
        if (process.env.REHEARSE) for (const [url, data] of [[/\/api\/performance\/cycles(\/[0-9a-f-]+)?$/, { id: "00000000-0000-0000-0000-000000000000", version: 1 }], [/\/launch$/, { people: 249 }]])
          await page.route(url, x => x.request().method() === "GET" ? x.continue() : (console.log("  stand-in for", x.request().method(), x.request().url().split("/api/")[1]), x.fulfill({ json: { data, errors: [], isSuccess: true } })));
        // This browser: the wait before the launch's own moment follows the slow clock, so the faces' wave is seen.
        await page.addInitScript(() => { const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 700 && window.__k ? ms / window.__k : ms, ...a); });
        await page.goto(SETUP); await r.there(button(page, "Next: Who's in")); await page.mouse.move(1100, 700);
      },
      async film({ page, rate, there, hold, to, move, click, clickThrough, type, cam, glide, see, proof, mark, sleep, committed }) {
        await move(1100, 700, 0.02); await cam({ x: 900, y: 330 }, 1.15, 0.02); await see("When does FY2027 run?", page.getByText("When does FY2027 run?").first()); await glide("the year's dates", { x: 900, y: 330 }, 1.25, 1.5);
        // Off camera: the two goals prepared before are picked again on this visit, so Fusion doesn't offer their ideas a second time.
        await page.goto(SETUP + "?step=goals"); await there(button(page, "Write your own").first()); const gone = button(page, "Remove this goal"); while (await gone.count()) { await gone.first().click(); await sleep(600); }
        for (const idea of ["Keep every site safe", "Go paperless on every project"]) { await page.locator("main").getByText(idea).first().locator("xpath=ancestor::*[.//button][1]").getByRole("button", { name: "Use it" }).click(); await button(page, /^Add to FY/).click(); await sleep(2500); }
        const own = button(page, "Write your own").first(); await own.click(); const goal = page.locator("#company-goal-title"), add = button(page, /^Add to FY/); await goal.waitFor(); await page.getByRole("radio", { name: /A number/ }).click(); await goal.focus(); await sleep(2500); await page.mouse.move(1180, 520); await move(1180, 520, 0.02);
        await page.evaluate(k => window.__pace?.(k), rate); mark("fade", { sec: 0.3 }); await cam({ x: 900, y: 370 }, 1.3, 0.02); await see("New company goal", page.getByText("New company goal").first()); await hold(0.4, "a new goal");
        await type("Win 20 new clients", 0.9); await hold(0.15); for (const [label, text, sec] of [["Today", "0", 0.1], ["Target", "20", 0.2], ["What's counted", "new clients", 0.5]]) { await page.getByLabel(label, { exact: true }).focus(); await type(text, sec); }
        const owner = button(page, "Choose an owner").or(page.getByRole("combobox", { name: "Choose an owner" })).first(); await to(owner, { sec: 0.55 }); await click("Choose an owner", 0.15); await page.getByPlaceholder("Find someone").last().focus(); await type("Rym", 0.2); const rym = page.getByRole("option", { name: /Rym Bouslama/ }).first(); await rym.waitFor(); await to(rym, { fx: 0.4, sec: 0.25 }); await click("Rym Bouslama", 0.1);
        await proof("20 new clients, Rym's goal", page.getByText("new clients, from 0").first(), 1.05);
        await to(add, { sec: 0.35 }); await click("Add to FY2027", 0.25); await see("Win 20 new clients, with the others", page.getByText("Win 20 new clients").first()); await glide("the company's goals", { x: 900, y: 330 }, 1.2, 0.8);
        await to(button(page, /^Next: Launch for 249/), { sec: 0.5 }); const press = page.getByRole("button", { name: "Hold to launch for 249 people" });
        await clickThrough("Next: Launch", async () => await press.isVisible() && await press.isEnabled()); await page.evaluate(k => window.__pace?.(k), rate); await cam({ x: 900, y: 440 }, 1.2, 0.02);
        await proof("249 people take part", page.getByText("people take part").first(), 1.1); await to(press, { sec: 0.6 }); await hold(0.2);
        await page.evaluate(k => { window.__k = k; }, rate); committed(); const at = await press.boundingBox(); mark("click", { on: "Hold to launch", x: at.x + at.width / 2, y: at.y + at.height / 2 }); await page.mouse.down();
        const live = page.getByRole("dialog").getByText("FY2027 is live"); for (const t = Date.now(); !(await live.isVisible().catch(() => false));) { await hold(0.1); if (Date.now() - t > 60000) throw new Error("the year didn't launch: " + (await page.locator("body").innerText()).slice(-300)); }
        await page.mouse.up(); await glide("the year is live", { x: 768, y: 430 }, 1.4, 1); await proof("249 people told", page.getByText(/249 people and their managers/).first(), 1.6);
      } },
    { name: "2-team-goal", plan: 9,
      async enter(r) {
        const { page } = r; await be(r, KARIM); await r.there(button(page, "Write the team's goal").or(page.getByRole("link", { name: "Write the team's goal" })).first()); await page.mouse.move(700, 620);
        if (process.env.REHEARSE) await page.route(/\/api\/performance\/.*(goals|strategy)/, x => x.request().method() === "GET" ? x.continue() : (console.log("  stand-in for", x.request().method(), x.request().url().split("/api/")[1]), x.fulfill({ json: { data: { node: { id: "00000000-0000-0000-0000-000000000000", version: 1 } }, errors: [], isSuccess: true } })));
      },
      async film({ page, rate, hold, to, move, click, clickThrough, type, cam, glide, see, proof, committed, sleep, there, mark }) {
        const main = page.locator("main"), go = main.getByRole("link", { name: "Write the team's goal" }).last(); await go.scrollIntoViewIfNeeded(); await sleep(400);
        const b = await go.boundingBox(); await move(700, 620, 0.02); await cam({ x: 915, y: b.y - 40 }, 1.3, 0.02); await see("Karim's task: the team's goal", main.getByText(/Write the team goal for/).first()); await hold(0.5, "Needs you"); await to(go, { sec: 0.45 });
        const goal = main.getByRole("textbox", { name: "The goal" }).or(main.locator("textarea")).first(); await clickThrough("Write the team's goal", async () => await goal.isVisible() && await main.getByText("Rym Bouslama").first().isVisible());
        await page.evaluate(k => window.__pace?.(k), rate); await cam({ x: 900, y: 470 }, 1.3, 0.02); await see("Under which company goal?", main.getByText("Under which company goal?")); await hold(0.2);
        const under = main.locator("button", { hasText: "Rym Bouslama" }).first(); await to(under, { fx: 0.6, sec: 0.5 }); await click("Win 20 new clients", 0.25); await goal.focus(); await type("Double the requests from our website", 1.3);
        for (const [label, text, sec] of [["Today", "50", 0.15], ["Target", "100", 0.2], ["What's counted", "requests a month", 0.6]]) { await page.getByLabel(label, { exact: true }).focus(); await type(text, sec); }
        await proof("100 requests a month, as the team sees it", main.getByText(/requests a month, from 50/).first(), 1.05); const pub = button(page, "Publish to your team"); await to(pub, { sec: 0.5 }); committed(); await click("Publish to your team", 0.4);
        if (process.env.REHEARSE) return hold(1); await goal.waitFor({ state: "detached" }); await there(main.getByText("Double the requests from our website").first()); await sleep(1500); await page.evaluate(k => window.__pace?.(k), rate); mark("fade", { sec: 0.3 }); await glide("the team has its goal", { x: 900, y: 330 }, 1.2, 0.8); await see("the team's goal, published", main.getByText("Double the requests from our website").first()); await hold(1, "published");
      } },
    title("3-card", "Twelve days later", YASMINE),
    { name: "3-plan", plan: 13,
      async enter(r) {
        const { page } = r; await be(r, YASMINE); if (process.env.REHEARSE) await pretend(r);
        // The ideas Fusion's AI gave her on 25 Dec, kept word for word: opening Goals asks for them again, and a changed plan asks for new ones.
        await page.route(/objective-coach\/starters$/, x => x.fulfill({ contentType: "application/json", path: IDEAS }));
        await page.goto(BASE); await r.there(page.getByRole("link", { name: "Write your plan" }).first()); await page.mouse.move(640, 430);
      },
      async film({ page, rate, hold, to, move, click, clickThrough, cam, glide, see, proof, scroll, committed, sleep, there, mark }) {
        const main = page.locator("main").first(), go = page.getByRole("link", { name: "Write your plan" }).first(), gap = button(page, "Add your first goal toward Karim's");
        await move(640, 430, 0.02); await cam({ x: 900, y: 270 }, 1.3, 0.02); await see("Yasmine's Home", main.locator("h1").first()); await hold(0.5, "her Home"); await to(go, { sec: 0.4 });
        await clickThrough("Write your plan", async () => await gap.isVisible() && await page.getByText("25% left to give").isVisible()); await page.evaluate(k => window.__pace?.(k), rate);
        await cam({ x: 900, y: 340 }, 1.22, 0.02); await see("a quarter of her year is left", page.getByText("25% left to give")); await to(gap, { fx: 0.35, sec: 0.7 }); await hold(0.5, "the gap under Karim's goal"); await click("Add your first goal toward Karim's", 0.2);
        const use = button(page, "Use it").first(); await see("the idea", main.getByText("Launch the new website").first()); await cam({ x: 900, y: 560 }, 1.35, 0.7); await hold(0.75, "three ideas"); await to(use, { sec: 0.5 }); await click("Use it", 0.5);
        const add = button(page, "Add to your plan"), by = (await add.boundingBox()).y - 640; await cam({ x: 900, y: 470 }, 1.3, 0.8); await scroll(main, by, 0.8);
        await proof("the idea's three steps", page.getByRole("textbox", { name: "Milestone 2" }), 1.1); await to(add, { sec: 0.5 }); committed(); await click("Add to your plan", 0.35);
        if (process.env.REHEARSE) return hold(1);
        await add.waitFor({ state: "detached" }); await main.evaluate(m => m.scrollTo({ top: 0, behavior: "instant" })); const send = button(page, "Send to Karim"); await there(send); for (const t = Date.now(); !(await send.isEnabled()) && Date.now() - t < 30000;) await sleep(300);
        await page.evaluate(k => window.__pace?.(k), rate); mark("fade", { sec: 0.3 }); await cam({ x: 900, y: 340 }, 1.22, 0.02); await see("the goal in her plan", main.getByText("Launch the new website").first()); await hold(0.6, "her plan is whole"); await to(send, { sec: 0.6 }); await click("Send to Karim", 0.35);
        const sent = main.getByText(/^With Karim/).first(); await there(sent); await page.evaluate(k => window.__pace?.(k), rate); mark("fade", { sec: 0.3 }); await proof("sent to Karim", sent, 1.6, { x: 900, y: 320 }, 1.3);
      } },
    { name: "4-approve", plan: 7,
      async enter(r) { await be(r, KARIM2); if (process.env.REHEARSE) await pretend(r); await r.there(button(r.page, "See " + WHO + "'s plan")); await r.page.mouse.move(900, 560); },
      async film({ page, rate, hold, to, move, click, clickThrough, cam, glide, see, proof, scroll, committed, sleep, there, mark }) {
        const main = page.locator("main").first(), his = page.getByRole("button", { name: "See " + WHO + "'s plan" }), panel = page.getByRole("dialog"), yes = panel.getByRole("button", { name: "Approve" });
        await move(900, 560, 0.02); await cam({ x: 900, y: 610 }, 1.3, 0.02); await see("her plan is waiting for him", his); await hold(0.6, "plans to approve"); await to(his, { fx: 0.6, sec: 0.5 });
        await clickThrough("her plan", async () => await yes.isVisible() && await panel.getByText("Double the requests from our website").isVisible()); await page.evaluate(k => window.__pace?.(k), rate);
        await cam({ x: 1130, y: 330 }, 1.4, 0.02); await proof("her goal under his", panel.getByText(WHO === "Yasmine" ? "Launch the new website" : "Get us on the first page of Google").last(), 1.05); await to(yes, { sec: 0.45 }); committed(); await click("Approve", 0.3);
        const done = panel.getByText(/^Approved|approved/).first(); await done.waitFor({ timeout: 30000 }).catch(() => {}); await see("approved", done); await hold(0.7, "approved");
        await page.goto(BASE + "performance/goals?tab=unit"); const mine = main.locator("a,button,li").filter({ hasText: /Yasmine Hamdi/ }).last(), card = WHO === "Yasmine" ? mine : main.getByText("Sana Ouni").first(); await there(card); await page.evaluate(k => window.__pace?.(k), rate);
        await page.mouse.move(1300, 330); await move(1300, 330, 0.02); mark("fade", { sec: 0.3 }); await cam({ x: 900, y: 420 }, 1.22, 0.02); await see("the team under his goal", main.getByText("Double the requests from our website").first());
        const b = await card.boundingBox(), by = Math.max(0, b.y + b.height - 730); await hold(0.5, "the team's goals"); if (by > 4) await scroll(main, by, 0.7); await proof("Yasmine, approved", card, 1.8);
      } },
    title("5-card", "Six months later", YASMINE3),
    { name: "5-behind", plan: 11,
      async enter(r) { await be(r, YASMINE3); if (process.env.REHEARSE) await pretend(r); await r.page.goto(BASE); await r.there(r.page.getByText("Karim, your manager").first()); await r.page.mouse.move(1290, 230); },
      async film(r) {
        const { page, hold, to, move, click, clickThrough, type, cam, glide, see, proof, committed, there, mark, sleep } = r, bell = page.getByRole("button", { name: /notification/i }).first(), main = page.locator("main").first();
        await move(1290, 230, 0.02); await cam({ x: 1200, y: 180 }, 2.4, 0.02); await see("her bell", bell); await to(bell, { sec: 0.45 }); await click("the bell", 0.25);
        const asks = page.getByRole("dialog").getByRole("button", { name: "Karim Belhadj asked for an update" }); await proof("Karim asks how it's going", asks, 1.0); await to(asks, { fx: 0.3, sec: 0.35 });
        await clickThrough("Karim's card", async () => await main.getByText(/51% expected by today/).isVisible()); await again(r); await cam({ x: 900, y: 250 }, 1.3, 0.02); await proof("35% done, 51% expected", main.getByText(/51% expected by today/).first(), 1.3);
        const up = main.getByRole("button", { name: "Update progress" }).first(), panel = page.getByRole("dialog").first(), step = panel.getByRole("checkbox").first(), note = panel.locator("textarea").first(), save = panel.getByRole("button", { name: "Save update" });
        await to(up, { sec: 0.5 }); await clickThrough("Update progress", async () => await step.isVisible() && await save.isVisible()); await again(r); await cam({ x: 1220, y: 500 }, 1.45, 0.02); await see("the goal's steps", panel.getByText("Agree on the design").first()); await to(step, { sec: 0.55 }); await click("Agree on the design", 0.2);
        await see("30% done", panel.getByText("30%", { exact: true }).first()); await hold(0.6, "0 to 30%"); await note.focus(); await type(NOTE, 1.8); await to(save, { sec: 0.45 }); committed(); await click("Save update", 0.35); if (process.env.REHEARSE) return hold(1);
        await note.waitFor({ state: "detached" }); const saved = panel.getByText(NOTE.slice(0, 40)).first(); await there(saved); await page.mouse.move(700, 640); await move(700, 640, 0.02); await again(r); mark("fade", { sec: 0.3 }); await cam({ x: 1220, y: 470 }, 1.45, 0.02);
        await proof("saved: 30%, and her note", saved, 1.9, { x: 1230, y: 500 }, 1.55);
      } },
    { name: "6-ask-ines", plan: 4,
      async enter(r) {
        const { page } = r; await be(r, YASMINE3); if (process.env.REHEARSE) await pretend(r); const ask = page.getByRole("dialog").getByRole("button", { name: /Ask for feedback/ }).first();
        if (!(await ask.count())) { await page.goto(BASE + "performance/goals?tab=you"); await page.locator("main button", { hasText: "Launch the new website" }).first().click(); }
        await r.there(ask); await ask.evaluate(e => e.scrollIntoView({ block: "center" })); await r.sleep(500); await page.mouse.move(700, 640);
      },
      async film(r) {
        const { page, hold, to, move, click, clickThrough, type, cam, see, proof, committed, there, mark, sleep } = r, ask = page.getByRole("dialog").getByRole("button", { name: /Ask for feedback/ }).first(), send = page.getByRole("button", { name: "Send request" });
        await move(700, 640, 0.02); mark("fade", { sec: 0.3 }); await cam({ x: 1220, y: 432 }, 1.45, 0.02); await see("Ask for feedback", ask); await to(ask, { sec: 0.55 }); await clickThrough("Ask for feedback", async () => await send.isVisible());
        const box = page.getByRole("dialog").filter({ has: send }).last(); await box.getByText("Search colleagues").click(); await sleep(2500); await page.keyboard.insertText("Ines"); const ines = page.getByRole("option", { name: /Ines Mejri/ }).first(); await ines.waitFor({ timeout: 30000 }); await ines.click(); await sleep(2500);
        const q = box.locator("textarea").first(); await q.focus(); await again(r); await cam({ x: 768, y: 432 }, 1.7, 0.02); await see("Ines Mejri is asked", box.getByText("Ines Mejri").first()); await type("What would you change in the new website before it goes live?", 1.2); await to(send, { sec: 0.35 }); committed(); await click("Send request", 0.3); if (process.env.REHEARSE) return hold(1);
        const on = page.getByRole("dialog").getByText(/Waiting on Ines/).first(); await there(on); await on.evaluate(e => e.scrollIntoView({ block: "center" })); await sleep(400); await again(r); mark("fade", { sec: 0.3 }); await cam({ x: 1230, y: 470 }, 1.5, 0.02); await proof("waiting on Ines", on, 1.1);
      } },
    { name: "7-ask-fusion", plan: 7,
      async enter(r) {
        const { page } = r; await be(r, KARIM3); let n = 0; // one question, never sent twice
        await page.route(/\/api\/assistant\//, x => x.request().method() === "GET" ? x.continue() : (console.log("  asked:", x.request().url().split("/api/")[1], ++n), process.env.REHEARSE || n > 1 ? x.abort() : x.continue()));
        await page.goto(BASE); await r.there(page.locator("main h1").first()); await page.mouse.move(700, 560);
      },
      async film(r) {
        const { page, hold, move, type, cam, glide, see, proof, committed, there, mark, sleep } = r;
        await move(700, 560, 0.02); mark("fade", { sec: 0.3 }); await cam({ x: 1110, y: 190 }, 1.8, 0.02); await hold(0.3, "his Home"); await page.keyboard.press("Control+k"); await hold(0.25); await type(QUESTION, 1.4); await see("Ask Fusion", page.getByRole("option", { name: /Ask Fusion/ }).first()); await hold(0.6, "the question"); if (process.env.REHEARSE) return hold(1);
        committed(); await page.keyboard.press("Enter"); await hold(0.4); const box = page.getByRole("region", { name: /Ask Fusion|Fusion/ }).last(); await box.waitFor(); const said = box.getByText(/Yasmine/).first();
        await said.waitFor({ timeout: 90000 }); for (const t = Date.now(); await box.locator(".animate-spin").count() && Date.now() - t < 60000;) await sleep(300); await there(said); console.log("  answer:", (await box.innerText()).replace(/\s+/g, " ").slice(0, 900));
        await again(r); mark("fade", { sec: 0.3 }); await cam({ x: 1240, y: 500 }, 1.5, 0.02); await see("the answer", said); await proof("Yasmine, named", said, 3.2, { x: 1260, y: 500 }, 1.65);
      } },
    { name: "8-one-on-one", plan: 11,
      async enter(r) { await be(r, KARIM3); if (process.env.REHEARSE) await pretend(r); await r.page.goto(ONE); await r.there(r.page.getByRole("link", { name: /Open 1:1/ }).first()); await r.page.mouse.move(560, 300); },
      async film(r) {
        const { page, hold, to, move, click, clickThrough, type, cam, glide, see, proof, committed, there, mark, sleep } = r, main = page.locator("main").first(), open = main.getByRole("link", { name: /Open 1:1/ }).first(), words = process.env.REHEARSE ? /The changes people asked for/ : /The design took longer than planned/;
        await move(560, 300, 0.02); mark("fade", { sec: 0.3 }); await cam({ x: 900, y: 270 }, 1.22, 0.02); await proof("Talk to Yasmine first", main.getByText(/^Talk to/).first(), 1.2); await to(open, { sec: 0.45 });
        const add = main.getByRole("button", { name: "Add a task" }), said = main.getByText(words).first(); await clickThrough("Open 1:1", async () => await add.isVisible() && await said.isVisible()); await page.mouse.move(760, 640); await move(760, 640, 0.02); await again(r);
        await cam({ x: 900, y: 494 }, 1.22, 0.02); await see("the agenda, already written", main.getByText("Agenda").first()); await proof("her own words", said, 3, { x: 820, y: 446 }, 1.4); await cam({ x: 987, y: 446 }, 1.4, 0.6); await hold(0.3); await to(add, { sec: 0.6 }); await click("Add a task", 0.2);
        const field = main.getByRole("textbox", { name: "Add a task" }), ok = main.getByRole("button", { name: "Add", exact: true }); await field.focus(); await type("Choose the project photos for the home page", 1.2); await to(ok, { sec: 0.4 }); committed(); await click("Add", 0.3); if (process.env.REHEARSE) return hold(1);
        const task = main.getByText("Choose the project photos for the home page").first(); await there(task); await move(760, 640, 0.5); await proof("one task for Yasmine", task, 1.7);
      } },
  ].map(scene),
};
